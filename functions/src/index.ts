/**
 * SQC Site Cloud Functions.
 * Every status change (report, NCR, inspection) goes through here, never from the apps,
 * so the workflow rules in @sqc/shared are always enforced and audited.
 */
import { createHash, randomBytes } from "node:crypto";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore, type Transaction } from "firebase-admin/firestore";
import { logger, setGlobalOptions } from "firebase-functions";
import { HttpsError, onCall, type CallableRequest } from "firebase-functions/v2/https";
import type { z } from "zod";
import {
  WorkflowError,
  createInspectionSchema,
  createNcrSchema,
  formatRef,
  inspectionStatusAfter,
  inviteUserSchema,
  ncrActionSchema,
  nextNcrStatus,
  nextReportStatus,
  recordInspectionSchema,
  reportActionSchema,
  reportFingerprint,
  type DailyReport,
  type Inspection,
  type Ncr,
  type Project,
  type Role,
  ChecklistError,
  checklistTemplate,
  evaluateChecklist,
  submitChecklistSchema,
  type ChecklistRun,
} from "@sqc/shared";
import { REGION } from "./config";

setGlobalOptions({ region: REGION, maxInstances: 10 });
initializeApp();
const db = getFirestore();
db.settings({ ignoreUndefinedProperties: true });
const STAFF: Role[] = ["admin", "pm", "engineer"];

interface Caller {
  uid: string;
  orgId: string;
  role: Role;
  name: string;
}

function caller(req: CallableRequest, allowed: Role[]): Caller {
  const a = req.auth;
  if (!a) throw new HttpsError("unauthenticated", "Sign in first");
  const orgId = a.token.orgId as string | undefined;
  const role = a.token.role as Role | undefined;
  if (!orgId || !role) throw new HttpsError("permission-denied", "Account is not set up");
  if (!allowed.includes(role)) throw new HttpsError("permission-denied", `Role ${role} cannot do this`);
  return { uid: a.uid, orgId, role, name: (a.token.name as string) ?? a.token.email ?? a.uid };
}

function parse<T extends z.ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success) throw new HttpsError("invalid-argument", r.error.issues.map((i) => i.message).join("; "));
  return r.data;
}

function wf<T>(fn: () => T): T {
  try {
    return fn();
  } catch (e) {
    if (e instanceof WorkflowError) {
      throw new HttpsError(e.code === "forbidden" ? "permission-denied" : "failed-precondition", e.message);
    }
    throw e;
  }
}

async function loadProject(tx: Transaction, orgId: string, projectId: string, uid: string, role: Role) {
  const snap = await tx.get(db.doc(`projects/${projectId}`));
  const p = snap.data() as Project | undefined;
  if (!p || p.orgId !== orgId) throw new HttpsError("not-found", "Project not found");
  if (role === "engineer" && !p.memberIds.includes(uid)) {
    throw new HttpsError("permission-denied", "You are not assigned to this project");
  }
  return { ref: snap.ref, data: p };
}

function audit(tx: Transaction, c: Caller, action: string, target: string, details?: Record<string, unknown>) {
  tx.create(db.collection("audit").doc(), {
    orgId: c.orgId,
    at: Date.now(),
    by: c.uid,
    action,
    target,
    ...(details ? { details } : {}),
  });
}

/** Queues an email. A later phase sends the outbox through Resend; for now it is only stored and logged. */
function queueMail(tx: Transaction, orgId: string, to: string[], subject: string, body: string) {
  if (to.length === 0) return;
  tx.create(db.collection("outbox").doc(), { orgId, to, subject, body, createdAt: Date.now(), sent: false });
}

// ---------------- users ----------------

export const inviteUser = onCall(async (req) => {
  const c = caller(req, ["admin"]);
  const input = parse(inviteUserSchema, req.data);
  const auth = getAuth();
  const tempPassword = randomBytes(9).toString("base64url");
  let uid: string;
  try {
    const existing = await auth.getUserByEmail(input.email);
    const claims = existing.customClaims as { orgId?: string } | undefined;
    if (claims?.orgId && claims.orgId !== c.orgId) {
      throw new HttpsError("already-exists", "This email belongs to another organisation");
    }
    uid = existing.uid;
  } catch (e) {
    if (e instanceof HttpsError) throw e;
    const u = await auth.createUser({ email: input.email, displayName: input.displayName, password: tempPassword });
    uid = u.uid;
  }
  await auth.setCustomUserClaims(uid, { orgId: c.orgId, role: input.role });
  await db.doc(`users/${uid}`).set({
    uid,
    orgId: c.orgId,
    email: input.email,
    displayName: input.displayName,
    role: input.role,
    lang: input.lang,
    active: true,
  });
  await db.collection("audit").add({ orgId: c.orgId, at: Date.now(), by: c.uid, action: "user.invite", target: uid, details: { role: input.role } });
  // In production send a password-reset link by email instead of showing a password.
  const emulator = process.env.FUNCTIONS_EMULATOR === "true";
  const resetLink = emulator ? undefined : await auth.generatePasswordResetLink(input.email);
  return { uid, tempPassword: emulator ? tempPassword : undefined, resetLink };
});

export const setUserActive = onCall(async (req) => {
  const c = caller(req, ["admin"]);
  const { uid, active } = req.data as { uid?: string; active?: boolean };
  if (!uid || typeof active !== "boolean") throw new HttpsError("invalid-argument", "uid and active are required");
  if (uid === c.uid) throw new HttpsError("failed-precondition", "You cannot disable your own account");
  const ref = db.doc(`users/${uid}`);
  const snap = await ref.get();
  if (snap.get("orgId") !== c.orgId) throw new HttpsError("not-found", "User not found");
  await getAuth().updateUser(uid, { disabled: !active });
  if (!active) await getAuth().revokeRefreshTokens(uid);
  await ref.update({ active });
  return { ok: true };
});

// ---------------- daily reports ----------------

export const reportAction = onCall(async (req) => {
  const c = caller(req, STAFF);
  const input = parse(reportActionSchema, req.data);
  return db.runTransaction(async (tx) => {
    const ref = db.doc(`reports/${input.reportId}`);
    const snap = await tx.get(ref);
    const r = snap.data() as DailyReport | undefined;
    if (!r || r.orgId !== c.orgId) throw new HttpsError("not-found", "Report not found");
    const project = await loadProject(tx, c.orgId, r.projectId, c.uid, c.role);
    if (input.action === "submit" && c.role === "engineer" && r.authorId !== c.uid) {
      throw new HttpsError("permission-denied", "Only the author can submit this report");
    }
    const to = wf(() => nextReportStatus(r.status, input.action, c.role, input.note));
    const now = Date.now();
    const patch: Record<string, unknown> = { status: to, updatedAt: now };
    if (input.action === "return" || input.action === "reopen") patch.reviewNote = input.note;
    if (input.action === "submit") patch.reviewNote = FieldValue.delete();
    if (input.action === "approve") {
      patch.approvedBy = c.uid;
      patch.approvedAt = now;
    }
    if (input.action === "publish") {
      const version = (r.version ?? 0) + 1;
      patch.version = version;
      patch.publishedAt = now;
      patch.publishedBy = c.uid;
      patch.contentHash = createHash("sha256").update(reportFingerprint({ ...r, version })).digest("hex");
      // all transaction reads must happen before the first write
      const clients = await tx.get(db.collection("users").where("orgId", "==", c.orgId).where("role", "==", "client"));
      for (const id of r.photoIds) tx.update(db.doc(`photos/${id}`), { clientVisible: true });
      const emails = clients.docs.filter((d) => project.data.clientIds.includes(d.id)).map((d) => d.get("email") as string);
      queueMail(tx, c.orgId, emails, `${project.data.code}: daily report ${r.date}`, `A new daily report for ${project.data.name} is available in the SQC portal.`);
    }
    tx.update(ref, patch);
    audit(tx, c, `report.${input.action}`, ref.id, { from: r.status, to, note: input.note });
    return { status: to, version: patch.version ?? r.version };
  });
});

// ---------------- NCRs ----------------

export const createNcr = onCall(async (req) => {
  const c = caller(req, STAFF);
  const input = parse(createNcrSchema, req.data);
  return db.runTransaction(async (tx) => {
    const project = await loadProject(tx, c.orgId, input.projectId, c.uid, c.role);
    const seq = ((project.data as unknown as { ncrSeq?: number }).ncrSeq ?? 0) + 1;
    const ref = db.collection("ncrs").doc();
    const now = Date.now();
    const ncr: Omit<Ncr, "id"> & { clientIds: string[] } = {
      orgId: c.orgId,
      projectId: input.projectId,
      ref: formatRef("NCR", seq),
      title: input.title,
      description: input.description,
      severity: input.severity,
      location: input.location,
      raisedBy: c.uid,
      raisedByName: c.name,
      responsibleParty: input.responsibleParty,
      dueDate: input.dueDate,
      status: "open",
      photoIds: input.photoIds,
      history: [{ at: now, by: c.uid, from: null, to: "open" }],
      createdAt: now,
      clientIds: project.data.clientIds,
    };
    tx.update(project.ref, { ncrSeq: seq });
    tx.create(ref, ncr);
    for (const id of input.photoIds) tx.update(db.doc(`photos/${id}`), { ncrId: ref.id, clientVisible: true });
    audit(tx, c, "ncr.create", ref.id, { ref: ncr.ref, severity: ncr.severity });
    return { id: ref.id, ref: ncr.ref };
  });
});

export const ncrAction = onCall(async (req) => {
  const c = caller(req, STAFF);
  const input = parse(ncrActionSchema, req.data);
  return db.runTransaction(async (tx) => {
    const ref = db.doc(`ncrs/${input.ncrId}`);
    const snap = await tx.get(ref);
    const n = snap.data() as Ncr | undefined;
    if (!n || n.orgId !== c.orgId) throw new HttpsError("not-found", "NCR not found");
    await loadProject(tx, c.orgId, n.projectId, c.uid, c.role);
    const to = wf(() => nextNcrStatus(n.status, input.action, c.role, input.note));
    const now = Date.now();
    const entry = { at: now, by: c.uid, from: n.status, to, ...(input.note ? { note: input.note } : {}) };
    tx.update(ref, {
      status: to,
      history: FieldValue.arrayUnion(entry),
      ...(to === "closed" ? { closedAt: now } : { closedAt: FieldValue.delete() }),
    });
    audit(tx, c, `ncr.${input.action}`, ref.id, { from: n.status, to });
    return { status: to };
  });
});

// ---------------- inspections ----------------

export const createInspection = onCall(async (req) => {
  const c = caller(req, STAFF);
  const input = parse(createInspectionSchema, req.data);
  return db.runTransaction(async (tx) => {
    const project = await loadProject(tx, c.orgId, input.projectId, c.uid, c.role);
    const seq = ((project.data as unknown as { irSeq?: number }).irSeq ?? 0) + 1;
    const ref = db.collection("inspections").doc();
    const ir: Omit<Inspection, "id"> & { clientIds: string[] } = {
      orgId: c.orgId,
      projectId: input.projectId,
      ref: formatRef("IR", seq),
      activity: input.activity,
      area: input.area,
      requestedBy: input.requestedBy,
      scheduledFor: input.scheduledFor,
      status: "scheduled",
      createdAt: Date.now(),
      clientIds: project.data.clientIds,
    };
    tx.update(project.ref, { irSeq: seq });
    tx.create(ref, ir);
    audit(tx, c, "inspection.create", ref.id, { ref: ir.ref });
    return { id: ref.id, ref: ir.ref };
  });
});

export const recordInspection = onCall(async (req) => {
  const c = caller(req, STAFF);
  const input = parse(recordInspectionSchema, req.data);
  if (input.result !== "approved" && !input.comments) {
    throw new HttpsError("invalid-argument", "Comments are required unless the result is approved");
  }
  return db.runTransaction(async (tx) => {
    const ref = db.doc(`inspections/${input.inspectionId}`);
    const snap = await tx.get(ref);
    const ir = snap.data() as Inspection | undefined;
    if (!ir || ir.orgId !== c.orgId) throw new HttpsError("not-found", "Inspection not found");
    await loadProject(tx, c.orgId, ir.projectId, c.uid, c.role);
    if (ir.status === "inspected") throw new HttpsError("failed-precondition", "Already inspected");
    const status = inspectionStatusAfter(input.result);
    tx.update(ref, {
      status,
      result: input.result,
      comments: input.comments ?? "",
      inspectedBy: c.uid,
      inspectedAt: Date.now(),
    });
    audit(tx, c, "inspection.record", ref.id, { result: input.result });
    return { status };
  });
});

// ---------------- checklists ----------------

export const submitChecklist = onCall(async (req) => {
  const c = caller(req, STAFF);
  const input = parse(submitChecklistSchema, req.data);
  const template = checklistTemplate(input.templateId);
  if (!template) throw new HttpsError("invalid-argument", "Unknown checklist");
  let evaluated: ReturnType<typeof evaluateChecklist>;
  try {
    evaluated = evaluateChecklist(template, input.answers, input.note);
  } catch (e) {
    if (e instanceof ChecklistError) throw new HttpsError("invalid-argument", e.message);
    throw e;
  }
  return db.runTransaction(async (tx) => {
    const project = await loadProject(tx, c.orgId, input.projectId, c.uid, c.role);
    if (input.inspectionId) {
      const ir = await tx.get(db.doc(`inspections/${input.inspectionId}`));
      if (!ir.exists || ir.get("projectId") !== input.projectId) throw new HttpsError("invalid-argument", "Inspection is not in this project");
    }
    for (const id of input.photoIds) {
      const ph = await tx.get(db.doc(`photos/${id}`));
      if (!ph.exists || ph.get("projectId") !== input.projectId) throw new HttpsError("invalid-argument", "Photo is not in this project");
    }
    const seq = ((project.data as unknown as { clSeq?: number }).clSeq ?? 0) + 1;
    const ref = db.collection("checklists").doc();
    const run: Omit<ChecklistRun, "id"> = {
      orgId: c.orgId,
      projectId: input.projectId,
      ref: formatRef("CL", seq),
      templateId: template.id,
      title: template.ar,
      area: input.area,
      ...(input.inspectionId ? { inspectionId: input.inspectionId } : {}),
      answers: input.answers,
      items: template.items,
      note: input.note,
      result: evaluated.result,
      photoIds: input.photoIds,
      createdBy: c.uid,
      createdByName: c.name,
      clientIds: project.data.clientIds,
      createdAt: Date.now(),
    };
    tx.update(project.ref, { clSeq: seq });
    tx.create(ref, run);
    for (const id of input.photoIds) tx.update(db.doc(`photos/${id}`), { clientVisible: true });
    audit(tx, c, "checklist.submit", ref.id, { ref: run.ref, result: run.result, failed: evaluated.failed });
    return { id: ref.id, ref: run.ref, result: run.result };
  });
});

logger.debug("SQC Site functions loaded", { region: REGION });
