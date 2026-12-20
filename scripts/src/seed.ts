/**
 * Fills the local emulators with demo data: one organisation, 5 users, 2 projects,
 * daily reports in every status, NCRs and inspections. Emulator only.
 * Run with the emulators up: pnpm seed
 */
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { readFileSync } from "node:fs";
import { checklistTemplate, formatRef, photoPath } from "@sqc/shared";
import { ORG, PASSWORD, USERS } from "./demo";

process.env.FIRESTORE_EMULATOR_HOST ??= "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";
process.env.FIREBASE_STORAGE_EMULATOR_HOST ??= "127.0.0.1:9199";
const PROJECT_ID = process.env.GCLOUD_PROJECT ?? "demo-sqc-site";
if (!PROJECT_ID.startsWith("demo-")) throw new Error("Seed runs only against a demo- emulator project");

initializeApp({ projectId: PROJECT_ID, storageBucket: `${PROJECT_ID}.appspot.com` });
const db = getFirestore();
const auth = getAuth();

const day = (offset: number) => {
  const d = new Date(Date.UTC(2026, 11, 19) + offset * 86_400_000);
  return d.toISOString().slice(0, 10);
};
/** 10 AM Riyadh on day(offset), so the weekly report has dated records. */
const at = (offset: number, h = 10) => new Date(`${day(offset)}T${String(h).padStart(2, "0")}:00:00+03:00`).getTime();

const demoPhoto = (n: number) => readFileSync(new URL(`../assets/demo-${n}.jpg`, import.meta.url));

async function main() {
  const uid: Record<string, string> = {};
  for (const u of USERS) {
    let rec;
    try {
      rec = await auth.getUserByEmail(u.email);
    } catch {
      rec = await auth.createUser({ email: u.email, password: PASSWORD, displayName: u.name });
    }
    await auth.setCustomUserClaims(rec.uid, { orgId: ORG, role: u.role });
    uid[u.key] = rec.uid;
    await db.doc(`users/${rec.uid}`).set({ uid: rec.uid, orgId: ORG, email: u.email, displayName: u.name, role: u.role, lang: "ar", active: true });
  }
  await db.doc(`orgs/${ORG}`).set({ id: ORG, name: "SQC Consultants", nameAr: "إس كيو سي للاستشارات الهندسية" });

  const now = Date.now();
  const projects = [
    {
      id: "p-office-tower",
      code: "SQC-24-01",
      name: "Office Tower, Al Malqa (demo)",
      nameAr: "برج مكتبي، حي الملقا (تجريبي)",
      clientName: "مطوّر عقاري (تجريبي)",
      city: "الرياض",
      location: { lat: 24.8105, lng: 46.6216 },
      phase: "construction",
      progress: 42,
      startDate: "2026-06-01",
      endDate: "2027-12-31",
      memberIds: [uid.pm, uid.eng1, uid.client],
      clientIds: [uid.client],
    },
    {
      id: "p-villas",
      code: "SQC-24-02",
      name: "Residential Compound, North Riyadh (demo)",
      nameAr: "مجمع فلل سكنية، شمال الرياض (تجريبي)",
      clientName: "مالك خاص (تجريبي)",
      city: "الرياض",
      location: { lat: 24.8689, lng: 46.7095 },
      phase: "construction",
      progress: 68,
      startDate: "2026-03-15",
      endDate: "2027-05-30",
      memberIds: [uid.pm, uid.eng2],
      clientIds: [],
    },
  ];
  for (const p of projects) {
    await db.doc(`projects/${p.id}`).set({ ...p, orgId: ORG, createdAt: now, ncrSeq: 0, irSeq: 0, clSeq: 0 });
  }

  const bucket = getStorage().bucket();
  async function photo(n: number, id: string, projectId: string, caption: string, by: string, clientIds: string[], clientVisible: boolean) {
    await bucket.file(photoPath(ORG, projectId, id)).save(demoPhoto(n), { contentType: "image/jpeg" });
    await db.doc(`photos/${id}`).set({
      id, orgId: ORG, projectId, storagePath: photoPath(ORG, projectId, id), caption, takenAt: now, takenBy: by, clientIds, clientVisible,
    });
  }

  const tower = projects[0]!;
  const base = {
    orgId: ORG,
    projectId: tower.id,
    authorId: uid.eng1,
    authorName: USERS[2]!.name,
    clientIds: tower.clientIds,
    equipment: ["رافعة برجية", "مضخة خرسانة"],
    createdAt: now,
    updatedAt: now,
  };
  const reports = [
    { id: "r-1", date: day(-3), status: "published", version: 1, weather: "sunny", temperatureC: 24,
      manpower: [{ trade: "حدادون", count: 14 }, { trade: "نجارون", count: 10 }, { trade: "عمالة عامة", count: 8 }],
      worksDone: "تركيب حديد التسليح لبلاطة الدور الثالث، المحور A إلى D.", issues: "تأخر توريد حديد قطر 16 ملم يومًا واحدًا.", photoIds: ["ph-1", "ph-2"], publishedAt: now },
    { id: "r-2", date: day(-2), status: "published", version: 1, weather: "dusty", temperatureC: 22,
      manpower: [{ trade: "حدادون", count: 12 }, { trade: "نجارون", count: 12 }],
      worksDone: "فحص التسليح واستلامه، وتجهيز الشدات لصب البلاطة.", issues: "", photoIds: ["ph-3"], publishedAt: now },
    { id: "r-3", date: day(-1), status: "submitted", version: 0, weather: "cloudy", temperatureC: 21,
      manpower: [{ trade: "خرسانة", count: 18 }],
      worksDone: "صب بلاطة الدور الثالث (حوالي 180 م³) وأخذ 6 مكعبات اختبار.", issues: "توقف المضخة 40 دقيقة.", photoIds: ["ph-4"] },
    { id: "r-4", date: day(0), status: "draft", version: 0, weather: "sunny", temperatureC: 23,
      manpower: [{ trade: "عمالة عامة", count: 6 }],
      worksDone: "معالجة الخرسانة بالرش، ونظافة الموقع.", issues: "", photoIds: [] },
  ];
  await photo(1, "ph-1", tower.id, "تسليح البلاطة، المحور B", uid.eng1, tower.clientIds, true);
  await photo(2, "ph-2", tower.id, "فواصل الحديد", uid.eng1, tower.clientIds, true);
  await photo(3, "ph-3", tower.id, "الشدات قبل الصب", uid.eng1, tower.clientIds, true);
  await photo(4, "ph-4", tower.id, "أثناء الصب", uid.eng1, tower.clientIds, false);
  for (const r of reports) {
    const { id, ...rest } = r;
    await db.doc(`reports/${id}`).set({ id, ...base, ...rest });
  }
  await db.doc("reports/r-5").set({
    id: "r-5", orgId: ORG, projectId: "p-villas", authorId: uid.eng2, authorName: USERS[3]!.name, clientIds: [],
    date: day(-1), status: "returned", version: 0, weather: "hot", temperatureC: 27,
    manpower: [{ trade: "بنّاؤون", count: 9 }], equipment: [], worksDone: "بناء جدران الطابق الأرضي للفيلا 4.",
    issues: "", photoIds: [], reviewNote: "أضف صور الجدران وعدد العمالة لكل مهنة.", createdAt: now, updatedAt: now,
  });

  const ncrs = [
    { id: "n-1", projectId: tower.id, seq: 1, title: "غطاء خرساني أقل من المطلوب", severity: "major", status: "awaiting_action",
      description: "الغطاء الخرساني في الكمرة B3 حوالي 20 ملم بدل 40 ملم حسب المخططات.", location: "الدور الثالث، كمرة B3", due: day(2), made: -3 },
    { id: "n-2", projectId: tower.id, seq: 2, title: "تخزين الأسمنت على الأرض مباشرة", severity: "minor", status: "closed",
      description: "أكياس أسمنت مخزنة على الأرض بدون طبالي وبدون تغطية.", location: "منطقة التخزين", due: day(-5), made: -5, closed: -2 },
    { id: "n-3", projectId: "p-villas", seq: 1, title: "شروخ في لياسة الفيلا 2", severity: "minor", status: "open",
      description: "شروخ شعرية في اللياسة الخارجية للواجهة الشمالية.", location: "فيلا 2، الواجهة الشمالية", due: day(-1), made: -4 },
  ];
  for (const n of ncrs) {
    const project = projects.find((p) => p.id === n.projectId)!;
    await db.doc(`ncrs/${n.id}`).set({
      id: n.id, orgId: ORG, projectId: n.projectId, ref: formatRef("NCR", n.seq), title: n.title, description: n.description,
      severity: n.severity, location: n.location, raisedBy: uid.eng1, raisedByName: USERS[2]!.name,
      responsibleParty: "المقاول الرئيسي", dueDate: n.due, status: n.status, photoIds: [],
      history: [{ at: at(n.made), by: uid.eng1, from: null, to: "open" }], clientIds: project.clientIds, createdAt: at(n.made),
      ...(n.closed !== undefined ? { closedAt: at(n.closed) } : {}),
    });
  }
  const irs = [
    { id: "i-1", projectId: tower.id, seq: 1, activity: "استلام تسليح بلاطة الدور الثالث", area: "الدور الثالث", status: "inspected", result: "approved_with_comments", comments: "زيادة الكراسي تحت الحديد العلوي." },
    { id: "i-2", projectId: tower.id, seq: 2, activity: "استلام عزل الخزان الأرضي", area: "الخزان الأرضي", status: "scheduled" },
    { id: "i-3", projectId: "p-villas", seq: 1, activity: "استلام تمديدات السباكة", area: "فيلا 4", status: "scheduled" },
  ];
  for (const i of irs) {
    const project = projects.find((p) => p.id === i.projectId)!;
    await db.doc(`inspections/${i.id}`).set({
      id: i.id, orgId: ORG, projectId: i.projectId, ref: formatRef("IR", i.seq), activity: i.activity, area: i.area,
      requestedBy: "المقاول الرئيسي", scheduledFor: `${day(1)}T09:00:00+03:00`, status: i.status,
      ...(i.result ? { result: i.result, comments: i.comments, inspectedBy: uid.eng1, inspectedAt: at(-2) } : {}),
      clientIds: project.clientIds, createdAt: now,
    });
  }
  const cls = [
    { id: "c-1", projectId: tower.id, seq: 1, templateId: "rebar", area: "بلاطة الدور الثالث", inspectionId: "i-1", fail: ["chairs"], made: at(-2), note: "الكراسي غير كافية تحت الحديد العلوي في الجهة الشمالية." },
    { id: "c-2", projectId: tower.id, seq: 2, templateId: "concrete-pour", area: "بلاطة الدور الثالث", fail: [] as string[], made: at(-2, 14), note: "" },
    { id: "c-3", projectId: "p-villas", seq: 1, templateId: "blockwork", area: "فيلا 2، الدور الأرضي", fail: [] as string[], made: at(-3), note: "" },
  ];
  for (const c of cls) {
    const project = projects.find((p) => p.id === c.projectId)!;
    const tpl = checklistTemplate(c.templateId)!;
    await db.doc(`checklists/${c.id}`).set({
      id: c.id, orgId: ORG, projectId: c.projectId, ref: formatRef("CL", c.seq), templateId: tpl.id, title: tpl.ar, area: c.area,
      ...(c.inspectionId ? { inspectionId: c.inspectionId } : {}),
      answers: Object.fromEntries(tpl.items.map((i) => [i.id, c.fail.includes(i.id) ? "fail" : "pass"])), items: tpl.items,
      note: c.note, result: c.fail.length ? "fail" : "pass", photoIds: [], createdBy: c.projectId === tower.id ? uid.eng1 : uid.eng2,
      createdByName: c.projectId === tower.id ? USERS[2]!.name : USERS[3]!.name, clientIds: project.clientIds, createdAt: c.made,
    });
  }
  await db.doc(`projects/${tower.id}`).update({ ncrSeq: 2, irSeq: 2, clSeq: 2 });
  await db.doc("projects/p-villas").update({ ncrSeq: 1, irSeq: 1, clSeq: 1 });

  console.log("Seeded demo data. Users (password %s):", PASSWORD);
  for (const u of USERS) console.log(`  ${u.role.padEnd(9)} ${u.email}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
