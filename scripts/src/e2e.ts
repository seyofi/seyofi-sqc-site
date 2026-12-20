/**
 * End-to-end checks against the emulators, signing in as each demo user with the
 * normal client SDK so the security rules and Cloud Functions are both exercised.
 * Run: pnpm e2e  (starts the emulators, seeds, then runs this file)
 */
import assert from "node:assert/strict";
import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from "firebase/auth";
import {
  addDoc, collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore, query, setDoc, setLogLevel, updateDoc, where,
} from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";
import { connectStorageEmulator, getBytes, getStorage, ref } from "firebase/storage";
import { checklistTemplate, photoPath, riyadhToday } from "@sqc/shared";
import { ORG, PASSWORD } from "./demo";

setLogLevel("silent"); // denied writes are expected in these checks
const PROJECT_ID = process.env.GCLOUD_PROJECT ?? "demo-sqc-site";
const REGION = "me-central2";
let n = 0;

async function as(email: string) {
  const app = initializeApp({ projectId: PROJECT_ID, apiKey: "demo-key", storageBucket: `${PROJECT_ID}.appspot.com` }, `app-${n++}`);
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  const fns = getFunctions(app, REGION);
  connectFunctionsEmulator(fns, "127.0.0.1", 5001);
  const storage = getStorage(app);
  connectStorageEmulator(storage, "127.0.0.1", 9199);
  const cred = await signInWithEmailAndPassword(auth, email, PASSWORD);
  const call = <T = unknown>(name: string, data: unknown) => httpsCallable(fns, name)(data).then((r) => r.data as T);
  return { app, db, call, storage, uid: cred.user.uid };
}

async function denied(p: Promise<unknown>, label: string) {
  try {
    await p;
  } catch (e) {
    const code = (e as { code?: string }).code ?? "";
    assert.ok(/permission|failed-precondition|unauthenticated|unauthorized/.test(code), `${label}: unexpected error ${code}`);
    return;
  }
  assert.fail(`${label}: expected to be denied`);
}

const results: string[] = [];
async function step(name: string, fn: () => Promise<void>) {
  await fn();
  results.push(`ok  ${name}`);
  console.log(`ok  ${name}`);
}

async function main() {
  const eng = await as("eng1@sqc.demo");
  const eng2 = await as("eng2@sqc.demo");
  const pm = await as("pm@sqc.demo");
  const client = await as("client@sqc.demo");
  const apps: FirebaseApp[] = [eng.app, eng2.app, pm.app, client.app];
  const tower = "p-office-tower";
  let reportId = "";

  await step("engineer creates a draft report directly (works offline)", async () => {
    const project = await getDoc(doc(eng.db, "projects", tower));
    const r = await addDoc(collection(eng.db, "reports"), {
      orgId: ORG, projectId: tower, date: riyadhToday(), authorId: eng.uid, authorName: "Eng", weather: "sunny",
      manpower: [{ trade: "حدادون", count: 6 }], equipment: [], worksDone: "e2e test works", issues: "", photoIds: [],
      clientIds: project.get("clientIds"), status: "draft", version: 0, createdAt: Date.now(), updatedAt: Date.now(),
    });
    reportId = r.id;
    await updateDoc(r, { id: r.id });
  });

  await step("engineer cannot set a draft to published by writing the status", async () => {
    await denied(updateDoc(doc(eng.db, "reports", reportId), { status: "published" }), "status write");
  });

  await step("engineer cannot create a draft for a project they are not on", async () => {
    await denied(addDoc(collection(eng.db, "reports"), {
      orgId: ORG, projectId: "p-villas", date: riyadhToday(), authorId: eng.uid, authorName: "Eng", weather: "sunny",
      manpower: [], equipment: [], worksDone: "x", issues: "", photoIds: [], clientIds: [], status: "draft", version: 0,
      createdAt: Date.now(), updatedAt: Date.now(),
    }), "other project");
  });

  await step("engineer uploads a photo and links it", async () => {
    const photoRef = doc(collection(eng.db, "photos"));
    await setDoc(photoRef, {
      id: photoRef.id, orgId: ORG, projectId: tower, storagePath: photoPath(ORG, tower, photoRef.id), caption: "e2e",
      takenAt: Date.now(), takenBy: eng.uid, clientIds: [client.uid], clientVisible: false,
    });
    await updateDoc(doc(eng.db, "reports", reportId), { photoIds: [photoRef.id] });
  });

  await step("client cannot see the draft", async () => {
    await denied(getDoc(doc(client.db, "reports", reportId)), "client draft read");
  });

  await step("engineer submits, and cannot approve", async () => {
    const r = await eng.call<{ status: string }>("reportAction", { reportId, action: "submit" });
    assert.equal(r.status, "submitted");
    await denied(eng.call("reportAction", { reportId, action: "approve" }), "engineer approve");
  });

  await step("PM must give a note to return a report", async () => {
    await denied(pm.call("reportAction", { reportId, action: "return" }), "return without note");
  });

  await step("PM approves and publishes; version and hash are set", async () => {
    await pm.call("reportAction", { reportId, action: "approve" });
    const r = await pm.call<{ status: string; version: number }>("reportAction", { reportId, action: "publish" });
    assert.equal(r.status, "published");
    assert.equal(r.version, 1);
    const snap = await getDoc(doc(pm.db, "reports", reportId));
    assert.match(snap.get("contentHash"), /^[0-9a-f]{64}$/);
  });

  await step("published report is locked for the engineer", async () => {
    await denied(updateDoc(doc(eng.db, "reports", reportId), { worksDone: "edited after publishing" }), "edit published");
  });

  await step("client sees only published reports of their project", async () => {
    const snap = await getDocs(query(collection(client.db, "reports"), where("clientIds", "array-contains", client.uid), where("status", "==", "published")));
    const ids = snap.docs.map((d) => d.id);
    assert.ok(ids.includes(reportId));
    assert.ok(snap.docs.every((d) => d.get("projectId") === tower));
    await denied(getDocs(query(collection(client.db, "reports"), where("clientIds", "array-contains", client.uid))), "client all statuses");
  });

  await step("client can open a photo of a published report, not of a draft", async () => {
    const bytes = await getBytes(ref(client.storage, photoPath(ORG, tower, "ph-1")));
    assert.ok(bytes.byteLength > 1000);
    await denied(getBytes(ref(client.storage, photoPath(ORG, tower, "ph-4"))), "draft photo");
  });

  await step("client cannot see the other project", async () => {
    await denied(getDoc(doc(client.db, "projects", "p-villas")), "other project");
  });

  let ncrId = "";
  await step("NCR runs open -> contractor -> verification -> closed with running refs", async () => {
    const c = await eng.call<{ id: string; ref: string }>("createNcr", {
      projectId: tower, title: "e2e NCR", description: "Honeycombing in column C4", severity: "major",
      location: "Level 3, C4", responsibleParty: "Main contractor", dueDate: riyadhToday(),
    });
    ncrId = c.id;
    assert.equal(c.ref, "NCR-003");
    await eng.call("ncrAction", { ncrId, action: "send_to_contractor" });
    await eng.call("ncrAction", { ncrId, action: "contractor_done" });
    await denied(eng.call("ncrAction", { ncrId, action: "reject_fix" }), "reject without note");
    const r = await eng.call<{ status: string }>("ncrAction", { ncrId, action: "verify_close" });
    assert.equal(r.status, "closed");
    const snap = await getDoc(doc(client.db, "ncrs", ncrId));
    assert.equal(snap.get("history").length, 4);
  });

  await step("engineer cannot reopen a closed NCR, PM can", async () => {
    await denied(eng.call("ncrAction", { ncrId, action: "reopen", note: "again" }), "engineer reopen");
    await pm.call("ncrAction", { ncrId, action: "reopen", note: "Cracks visible again" });
  });

  await step("engineer of another project cannot act on this NCR", async () => {
    await denied(eng2.call("ncrAction", { ncrId, action: "send_to_contractor" }), "eng2 ncr");
  });

  await step("inspection: rejected needs comments and goes to re-inspection", async () => {
    const c = await eng.call<{ id: string; ref: string }>("createInspection", {
      projectId: tower, activity: "Waterproofing of roof", area: "Roof", requestedBy: "Main contractor", scheduledFor: `${riyadhToday()}T10:00:00+03:00`,
    });
    assert.equal(c.ref, "IR-003");
    await assert.rejects(eng.call("recordInspection", { inspectionId: c.id, result: "rejected" }));
    const r = await eng.call<{ status: string }>("recordInspection", { inspectionId: c.id, result: "rejected", comments: "Overlaps under 10 cm" });
    assert.equal(r.status, "reinspection");
  });

  await step("nobody writes NCRs or audit entries directly", async () => {
    await denied(updateDoc(doc(pm.db, "ncrs", ncrId), { status: "closed" }), "direct ncr write");
    await denied(getDocs(query(collection(eng.db, "audit"), where("orgId", "==", ORG))), "engineer reads audit");
    const audit = await getDocs(query(collection(pm.db, "audit"), where("orgId", "==", ORG)));
    assert.ok(audit.size >= 8);
  });

  await step("checklists: every item answered, a failed item needs a note, and only assigned staff submit", async () => {
    const tpl = checklistTemplate("rebar")!;
    const answers: Record<string, string> = Object.fromEntries(tpl.items.map((i) => [i.id, "pass"]));
    const ok = await eng.call<{ ref: string; result: string; id: string }>("submitChecklist", { projectId: tower, templateId: "rebar", area: "Roof slab", answers });
    assert.equal(ok.ref, "CL-003");
    assert.equal(ok.result, "pass");
    const { chairs: _c, ...missing } = answers;
    await assert.rejects(eng.call("submitChecklist", { projectId: tower, templateId: "rebar", area: "Roof slab", answers: missing }));
    await assert.rejects(eng.call("submitChecklist", { projectId: tower, templateId: "rebar", area: "Roof slab", answers: { ...answers, chairs: "fail" } }));
    const bad = await eng.call<{ result: string }>("submitChecklist", { projectId: tower, templateId: "rebar", area: "Roof slab", answers: { ...answers, chairs: "fail" }, note: "Add chairs" });
    assert.equal(bad.result, "fail");
    await denied(eng2.call("submitChecklist", { projectId: tower, templateId: "rebar", area: "x", answers }), "engineer of another project");
    await denied(setDoc(doc(pm.db, "checklists", "forged"), { orgId: ORG, projectId: tower, clientIds: [client.uid] }), "direct checklist write");
    const seen = await getDoc(doc(client.db, "checklists", ok.id));
    assert.equal(seen.get("result"), "pass");
    await denied(getDocs(query(collection(eng2.db, "checklists"), where("clientIds", "array-contains", client.uid))), "engineer queries by clientIds");
  });

  await step("the queries the apps use are allowed by the rules", async () => {
    // field app: engineer's own projects
    const mine = await getDocs(query(collection(eng.db, "projects"), where("orgId", "==", ORG), where("memberIds", "array-contains", eng.uid)));
    assert.deepEqual(mine.docs.map((d) => d.id), [tower]);
    // portal: PM review queue
    const queue = await getDocs(query(collection(pm.db, "reports"), where("orgId", "==", ORG), where("status", "in", ["submitted", "approved"])));
    assert.ok(queue.size >= 1);
    // portal: client project page
    const scope = (c: string) => query(collection(client.db, c), where("clientIds", "array-contains", client.uid), where("projectId", "==", tower));
    assert.equal((await getDocs(query(collection(client.db, "projects"), where("clientIds", "array-contains", client.uid)))).size, 1);
    assert.ok((await getDocs(scope("ncrs"))).size >= 2);
    assert.ok((await getDocs(scope("inspections"))).size >= 2);
    assert.ok((await getDocs(scope("checklists"))).size >= 4);
    assert.equal((await getDocs(query(collection(eng.db, "checklists"), where("orgId", "==", ORG), where("projectId", "==", tower)))).size, 4);
    const photos = await getDocs(query(collection(client.db, "photos"), where("clientIds", "array-contains", client.uid), where("projectId", "==", tower), where("clientVisible", "==", true)));
    assert.ok(photos.docs.every((d) => d.get("clientVisible") === true) && photos.size >= 3);
    // a client cannot change project progress
    await denied(updateDoc(doc(client.db, "projects", tower), { progress: 100 }), "client progress");
  });

  await Promise.all(apps.map((a) => deleteApp(a)));
  console.log(`\n${results.length} checks passed`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
