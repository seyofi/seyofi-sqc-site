/** The Cloud Functions, run inside the browser for the demo. Same rules via @sqc/shared. */
import {
  WorkflowError, createInspectionSchema, createNcrSchema, formatRef, inspectionStatusAfter, inviteUserSchema, ncrActionSchema,
  nextNcrStatus, nextReportStatus, recordInspectionSchema, reportActionSchema, type Role,
  ChecklistError, checklistTemplate, evaluateChecklist, submitChecklistSchema,
} from "@sqc/shared";
import { auth } from "./auth";
import { all, FakeError, newId, read, write } from "./store";

export const getFunctions = () => ({});
export const connectFunctionsEmulator = () => {};

type Caller = { uid: string; orgId: string; role: Role; name: string };
type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

function caller(allowed: Role[]): Caller {
  const u = auth.currentUser;
  if (!u) throw new FakeError("functions/unauthenticated", "Sign in first");
  const p = read("users", u.uid) as Doc;
  if (!allowed.includes(p.role)) throw new FakeError("functions/permission-denied", `Role ${p.role} cannot do this`);
  return { uid: u.uid, orgId: p.orgId, role: p.role, name: p.displayName };
}

function parse<T>(schema: { safeParse(d: unknown): { success: boolean; data?: T; error?: { issues: { message: string }[] } } }, data: unknown): T {
  const r = schema.safeParse(data);
  if (!r.success) throw new FakeError("functions/invalid-argument", r.error!.issues.map((i) => i.message).join("; "));
  return r.data as T;
}

function wf<T>(fn: () => T): T {
  try {
    return fn();
  } catch (e) {
    if (e instanceof WorkflowError) throw new FakeError(e.code === "forbidden" ? "functions/permission-denied" : "functions/failed-precondition", e.message);
    throw e;
  }
}

function project(c: Caller, id: string): Doc {
  const p = read("projects", id) as Doc | undefined;
  if (!p || p.orgId !== c.orgId) throw new FakeError("functions/not-found", "Project not found");
  if (c.role === "engineer" && !p.memberIds.includes(c.uid)) throw new FakeError("functions/permission-denied", "You are not assigned to this project");
  return p;
}

function audit(c: Caller, action: string, target: string, details?: Doc) {
  write("audit", newId(), { orgId: c.orgId, at: Date.now(), by: c.uid, action, target, ...(details ? { details } : {}) });
}

async function sha256(text: string): Promise<string> {
  try {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return newId().padEnd(64, "0");
  }
}

const STAFF: Role[] = ["admin", "pm", "engineer"];

const handlers: Record<string, (data: unknown) => Promise<unknown>> = {
  async reportAction(data) {
    const c = caller(STAFF);
    const input = parse<{ reportId: string; action: "submit" | "approve" | "return" | "publish" | "reopen"; note?: string }>(reportActionSchema, data);
    const r = read("reports", input.reportId) as Doc | undefined;
    if (!r || r.orgId !== c.orgId) throw new FakeError("functions/not-found", "Report not found");
    project(c, r.projectId);
    if (input.action === "submit" && c.role === "engineer" && r.authorId !== c.uid) throw new FakeError("functions/permission-denied", "Only the author can submit");
    const to = wf(() => nextReportStatus(r.status, input.action, c.role, input.note));
    const patch: Doc = { status: to, updatedAt: Date.now() };
    if (input.action === "return" || input.action === "reopen") patch.reviewNote = input.note;
    if (input.action === "submit") patch.reviewNote = undefined;
    if (input.action === "publish") {
      patch.version = (r.version ?? 0) + 1;
      patch.publishedAt = Date.now();
      patch.contentHash = await sha256(JSON.stringify({ ...r, version: patch.version }));
      for (const id of r.photoIds) write("photos", id, { clientVisible: true }, true);
    }
    write("reports", r.id, patch, true);
    audit(c, `report.${input.action}`, r.id, { from: r.status, to });
    return { status: to, version: patch.version ?? r.version };
  },

  async createNcr(data) {
    const c = caller(STAFF);
    const input = parse<Doc>(createNcrSchema, data);
    const p = project(c, input.projectId);
    const seq = (p.ncrSeq ?? 0) + 1;
    const id = newId();
    const now = Date.now();
    write("projects", p.id, { ncrSeq: seq }, true);
    write("ncrs", id, {
      id, orgId: c.orgId, projectId: p.id, ref: formatRef("NCR", seq), ...input, raisedBy: c.uid, raisedByName: c.name, status: "open",
      history: [{ at: now, by: c.uid, from: null, to: "open" }], clientIds: p.clientIds, createdAt: now,
    });
    audit(c, "ncr.create", id);
    return { id, ref: formatRef("NCR", seq) };
  },

  async ncrAction(data) {
    const c = caller(STAFF);
    const input = parse<{ ncrId: string; action: "send_to_contractor" | "contractor_done" | "verify_close" | "reject_fix" | "reopen"; note?: string }>(ncrActionSchema, data);
    const n = read("ncrs", input.ncrId) as Doc | undefined;
    if (!n || n.orgId !== c.orgId) throw new FakeError("functions/not-found", "NCR not found");
    project(c, n.projectId);
    const to = wf(() => nextNcrStatus(n.status, input.action, c.role, input.note));
    const now = Date.now();
    write("ncrs", n.id, {
      status: to,
      history: [...n.history, { at: now, by: c.uid, from: n.status, to, ...(input.note ? { note: input.note } : {}) }],
      closedAt: to === "closed" ? now : undefined,
    }, true);
    audit(c, `ncr.${input.action}`, n.id);
    return { status: to };
  },

  async createInspection(data) {
    const c = caller(STAFF);
    const input = parse<Doc>(createInspectionSchema, data);
    const p = project(c, input.projectId);
    const seq = (p.irSeq ?? 0) + 1;
    const id = newId();
    write("projects", p.id, { irSeq: seq }, true);
    write("inspections", id, { id, orgId: c.orgId, ...input, ref: formatRef("IR", seq), status: "scheduled", clientIds: p.clientIds, createdAt: Date.now() });
    audit(c, "inspection.create", id);
    return { id, ref: formatRef("IR", seq) };
  },

  async recordInspection(data) {
    const c = caller(STAFF);
    const input = parse<{ inspectionId: string; result: "approved" | "approved_with_comments" | "rejected"; comments?: string }>(recordInspectionSchema, data);
    if (input.result !== "approved" && !input.comments) throw new FakeError("functions/invalid-argument", "Comments are required unless the result is approved");
    const i = read("inspections", input.inspectionId) as Doc | undefined;
    if (!i || i.orgId !== c.orgId) throw new FakeError("functions/not-found", "Inspection not found");
    project(c, i.projectId);
    if (i.status === "inspected") throw new FakeError("functions/failed-precondition", "Already inspected");
    const status = inspectionStatusAfter(input.result);
    write("inspections", i.id, { status, result: input.result, comments: input.comments ?? "", inspectedBy: c.uid, inspectedAt: Date.now() }, true);
    audit(c, "inspection.record", i.id);
    return { status };
  },

  async submitChecklist(data) {
    const c = caller(STAFF);
    const input = parse<{ projectId: string; templateId: string; area: string; inspectionId?: string; answers: Record<string, "pass" | "fail" | "na">; note: string; photoIds: string[] }>(submitChecklistSchema, data);
    const tpl = checklistTemplate(input.templateId);
    if (!tpl) throw new FakeError("functions/invalid-argument", "Unknown checklist");
    let result: "pass" | "fail";
    try {
      result = evaluateChecklist(tpl, input.answers, input.note).result;
    } catch (e) {
      if (e instanceof ChecklistError) throw new FakeError("functions/invalid-argument", e.message);
      throw e;
    }
    const p = project(c, input.projectId);
    const seq = (p.clSeq ?? 0) + 1;
    const id = newId();
    write("projects", p.id, { clSeq: seq }, true);
    write("checklists", id, {
      id, orgId: c.orgId, projectId: p.id, ref: formatRef("CL", seq), templateId: tpl.id, title: tpl.ar, area: input.area,
      ...(input.inspectionId ? { inspectionId: input.inspectionId } : {}), answers: input.answers, items: tpl.items, note: input.note,
      result, photoIds: input.photoIds, createdBy: c.uid, createdByName: c.name, clientIds: p.clientIds, createdAt: Date.now(),
    });
    audit(c, "checklist.submit", id);
    return { id, ref: formatRef("CL", seq), result };
  },

  async inviteUser(data) {
    const c = caller(["admin"]);
    const input = parse<{ email: string; displayName: string; role: Role; lang: string }>(inviteUserSchema, data);
    const authRec = all("_auth")[input.email] as Doc | undefined;
    const uid = authRec?.uid ?? `u-${newId()}`;
    const tempPassword = authRec ? undefined : Math.random().toString(36).slice(2, 10) + "A1";
    if (!authRec) write("_auth", input.email, { uid, password: tempPassword, disabled: false });
    write("users", uid, { uid, orgId: c.orgId, email: input.email, displayName: input.displayName, role: input.role, lang: input.lang, active: true });
    audit(c, "user.invite", uid);
    return { uid, tempPassword };
  },

  async setUserActive(data) {
    const c = caller(["admin"]);
    const { uid, active } = data as { uid: string; active: boolean };
    if (uid === c.uid) throw new FakeError("functions/failed-precondition", "You cannot disable your own account");
    const u = read("users", uid) as Doc;
    write("users", uid, { active }, true);
    write("_auth", u.email, { disabled: !active }, true);
    return { ok: true };
  },
};

export function httpsCallable(_f: unknown, name: string) {
  return async (data: unknown) => {
    const h = handlers[name];
    if (!h) throw new FakeError("functions/not-found", `Unknown function ${name}`);
    return { data: await h(data) };
  };
}
