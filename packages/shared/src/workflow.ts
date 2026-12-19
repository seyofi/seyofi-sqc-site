/**
 * State machines for reports, inspections and NCRs.
 * The Cloud Functions are the only writers of status fields; they call these
 * helpers so the rules live in one place and are unit tested.
 */
import type { InspectionResult, InspectionStatus, NcrStatus, ReportStatus, Role } from "./model";

export type ReportAction = "submit" | "approve" | "return" | "publish" | "reopen";

interface Transition<S extends string> {
  from: readonly S[];
  to: S;
  roles: readonly Role[];
}

export const REPORT_FLOW: Record<ReportAction, Transition<ReportStatus>> = {
  // the engineer sends a draft (or a returned report) for review
  submit: { from: ["draft", "returned"], to: "submitted", roles: ["engineer", "pm", "admin"] },
  // the project manager approves or sends it back with a note
  approve: { from: ["submitted"], to: "approved", roles: ["pm", "admin"] },
  return: { from: ["submitted", "approved"], to: "returned", roles: ["pm", "admin"] },
  // only approved reports reach the client
  publish: { from: ["approved"], to: "published", roles: ["pm", "admin"] },
  // a published report can be withdrawn for correction; publishing again bumps the version
  reopen: { from: ["published"], to: "returned", roles: ["admin"] },
};

export type NcrAction = "send_to_contractor" | "contractor_done" | "verify_close" | "reject_fix" | "reopen";

export const NCR_FLOW: Record<NcrAction, Transition<NcrStatus>> = {
  send_to_contractor: { from: ["open"], to: "awaiting_action", roles: ["engineer", "pm", "admin"] },
  contractor_done: { from: ["awaiting_action"], to: "awaiting_verification", roles: ["engineer", "pm", "admin"] },
  verify_close: { from: ["awaiting_verification"], to: "closed", roles: ["engineer", "pm", "admin"] },
  reject_fix: { from: ["awaiting_verification"], to: "awaiting_action", roles: ["engineer", "pm", "admin"] },
  reopen: { from: ["closed"], to: "open", roles: ["pm", "admin"] },
};

export class WorkflowError extends Error {
  constructor(
    public code: "invalid-transition" | "forbidden" | "note-required",
    message: string,
  ) {
    super(message);
  }
}

function check<S extends string>(t: Transition<S>, from: S, role: Role, action: string): S {
  if (!t.roles.includes(role)) throw new WorkflowError("forbidden", `Role ${role} cannot ${action}`);
  if (!t.from.includes(from)) throw new WorkflowError("invalid-transition", `Cannot ${action} from ${from}`);
  return t.to;
}

export function nextReportStatus(from: ReportStatus, action: ReportAction, role: Role, note?: string): ReportStatus {
  if (action === "return" && !note?.trim()) {
    throw new WorkflowError("note-required", "A note is required when returning a report");
  }
  return check(REPORT_FLOW[action], from, role, action);
}

export function nextNcrStatus(from: NcrStatus, action: NcrAction, role: Role, note?: string): NcrStatus {
  if ((action === "reject_fix" || action === "reopen") && !note?.trim()) {
    throw new WorkflowError("note-required", "A note is required for this action");
  }
  return check(NCR_FLOW[action], from, role, action);
}

/** Actions a given role can take on a report right now. Used to show buttons. */
export function reportActionsFor(status: ReportStatus, role: Role): ReportAction[] {
  return (Object.keys(REPORT_FLOW) as ReportAction[]).filter(
    (a) => REPORT_FLOW[a].from.includes(status) && REPORT_FLOW[a].roles.includes(role),
  );
}

export function ncrActionsFor(status: NcrStatus, role: Role): NcrAction[] {
  return (Object.keys(NCR_FLOW) as NcrAction[]).filter(
    (a) => NCR_FLOW[a].from.includes(status) && NCR_FLOW[a].roles.includes(role),
  );
}

export function inspectionStatusAfter(result: InspectionResult): InspectionStatus {
  return result === "rejected" ? "reinspection" : "inspected";
}

/** Formats a running reference number, e.g. ("NCR", 7) -> "NCR-007". */
export function formatRef(prefix: string, n: number): string {
  return `${prefix}-${String(n).padStart(3, "0")}`;
}

/** Days an NCR is past its due date (0 if not overdue or closed). */
export function ncrOverdueDays(dueDate: string, status: NcrStatus, today: Date = new Date()): number {
  if (status === "closed") return 0;
  const due = new Date(`${dueDate}T23:59:59Z`).getTime();
  const diff = today.getTime() - due;
  return diff > 0 ? Math.ceil(diff / 86_400_000) : 0;
}

/** Stable string of the fields a client sees, hashed when a report is published. */
export function reportFingerprint(r: {
  projectId: string;
  date: string;
  authorId: string;
  weather: string;
  manpower: { trade: string; count: number }[];
  equipment: string[];
  worksDone: string;
  issues: string;
  photoIds: string[];
  version: number;
}): string {
  return JSON.stringify([
    r.projectId,
    r.date,
    r.authorId,
    r.weather,
    r.manpower.map((m) => [m.trade, m.count]),
    [...r.equipment],
    r.worksDone,
    r.issues,
    [...r.photoIds],
    r.version,
  ]);
}

export function totalManpower(lines: { count: number }[]): number {
  return lines.reduce((s, l) => s + (Number.isFinite(l.count) ? l.count : 0), 0);
}
