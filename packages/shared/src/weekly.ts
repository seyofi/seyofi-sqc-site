/**
 * Weekly client report: the week's numbers, worked out from the same records the portal already shows.
 * Weeks run Sunday to Saturday, as the Saudi work week does. All dates are Riyadh dates.
 */
import type { ChecklistRun } from "./checklists";
import type { DailyReport, Inspection, Ncr } from "./model";
import { riyadhToday } from "./i18n";
import { ncrOverdueDays, totalManpower } from "./workflow";

const DAY = 86_400_000;

function utcNoon(iso: string): number {
  return new Date(`${iso}T12:00:00Z`).getTime();
}

function isoOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Sunday-to-Saturday week that holds the given Riyadh date. */
export function weekOf(iso: string): { start: string; end: string; days: string[] } {
  const t = utcNoon(iso);
  const dow = new Date(t).getUTCDay(); // 0 = Sunday
  const start = t - dow * DAY;
  const days = Array.from({ length: 7 }, (_, i) => isoOf(start + i * DAY));
  return { start: days[0]!, end: days[6]!, days };
}

/** Start of the week before or after, for the arrows on the report page. */
export function shiftWeek(start: string, weeks: number): string {
  return isoOf(utcNoon(start) + weeks * 7 * DAY);
}

/** Riyadh date of a millisecond timestamp. */
export function riyadhDate(ms: number): string {
  return riyadhToday(new Date(ms));
}

function inWeek(iso: string | undefined, w: { start: string; end: string }): boolean {
  return !!iso && iso >= w.start && iso <= w.end;
}

export interface WeekSummary {
  start: string;
  end: string;
  /** Published daily reports in the week, oldest first. */
  reports: DailyReport[];
  /** Days of the week with no published report (Fridays left out). */
  missingDays: string[];
  /** Sum of each day's manpower, i.e. worker-days. */
  manDays: number;
  peakManpower: number;
  ncrsRaised: Ncr[];
  ncrsClosed: Ncr[];
  /** Still open at the end of the week (or now, for the current week). */
  ncrsOpen: Ncr[];
  ncrsOverdue: Ncr[];
  inspections: Inspection[];
  inspectionsApproved: number;
  inspectionsRejected: number;
  checklists: ChecklistRun[];
  checklistsFailed: number;
}

/**
 * Builds the week's summary. Only published reports count, because the weekly report is
 * a client document; drafts and reports awaiting review never appear in it.
 */
export function summarizeWeek(
  weekStart: string,
  data: { reports: DailyReport[]; ncrs: Ncr[]; inspections: Inspection[]; checklists: ChecklistRun[] },
  now: Date = new Date(),
): WeekSummary {
  const w = weekOf(weekStart);
  const endMs = utcNoon(w.end) + 12 * 3_600_000 - 3 * 3_600_000; // end of Saturday, Riyadh (UTC+3)
  const asOf = new Date(Math.min(now.getTime(), endMs));
  const reports = data.reports.filter((r) => r.status === "published" && inWeek(r.date, w)).sort((a, b) => a.date.localeCompare(b.date));
  const today = riyadhToday(now);
  const reported = new Set(reports.map((r) => r.date));
  const missingDays = w.days.filter((d) => d <= today && new Date(utcNoon(d)).getUTCDay() !== 5 && !reported.has(d));
  const perDay = reports.map((r) => totalManpower(r.manpower));

  const raisedBy = (n: Ncr) => n.createdAt <= endMs;
  const closedBy = (n: Ncr) => n.closedAt !== undefined && n.closedAt <= endMs;
  const ncrsOpen = data.ncrs.filter((n) => raisedBy(n) && !closedBy(n));
  const inspections = data.inspections
    .filter((i) => (i.inspectedAt !== undefined && inWeek(riyadhDate(i.inspectedAt), w)) || (!i.inspectedAt && inWeek(i.scheduledFor.slice(0, 10), w)))
    .sort((a, b) => a.ref.localeCompare(b.ref));
  const checklists = data.checklists.filter((c) => inWeek(riyadhDate(c.createdAt), w)).sort((a, b) => a.createdAt - b.createdAt);

  return {
    start: w.start,
    end: w.end,
    reports,
    missingDays,
    manDays: perDay.reduce((s, n) => s + n, 0),
    peakManpower: perDay.length ? Math.max(...perDay) : 0,
    ncrsRaised: data.ncrs.filter((n) => inWeek(riyadhDate(n.createdAt), w)),
    ncrsClosed: data.ncrs.filter((n) => n.closedAt !== undefined && inWeek(riyadhDate(n.closedAt), w)),
    ncrsOpen,
    ncrsOverdue: ncrsOpen.filter((n) => ncrOverdueDays(n.dueDate, "open", asOf) > 0),
    inspections,
    inspectionsApproved: inspections.filter((i) => i.result === "approved" || i.result === "approved_with_comments").length,
    inspectionsRejected: inspections.filter((i) => i.result === "rejected").length,
    checklists,
    checklistsFailed: checklists.filter((c) => c.result === "fail").length,
  };
}
