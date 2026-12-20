import { describe, expect, it } from "vitest";
import type { DailyReport, Inspection, Ncr } from "./model";
import { shiftWeek, summarizeWeek, weekOf } from "./weekly";

const ms = (iso: string, hour = 9) => new Date(`${iso}T${String(hour).padStart(2, "0")}:00:00+03:00`).getTime();
const report = (date: string, status: DailyReport["status"], count: number) =>
  ({ date, status, manpower: [{ trade: "x", count }] }) as unknown as DailyReport;
const ncr = (createdAt: number, closedAt?: number, dueDate = "2026-12-30") =>
  ({ createdAt, closedAt, dueDate, status: closedAt ? "closed" : "open" }) as unknown as Ncr;

describe("weekly report", () => {
  it("weeks run Sunday to Saturday", () => {
    // 2026-12-20 is a Sunday
    expect(weekOf("2026-12-20")).toMatchObject({ start: "2026-12-20", end: "2026-12-26" });
    expect(weekOf("2026-12-26").start).toBe("2026-12-20");
    expect(weekOf("2026-12-19").start).toBe("2026-12-13");
    expect(shiftWeek("2026-12-20", -1)).toBe("2026-12-13");
  });

  it("counts only published reports in the week and lists missing work days", () => {
    const s = summarizeWeek(
      "2026-12-13",
      {
        reports: [report("2026-12-13", "published", 40), report("2026-12-14", "published", 55), report("2026-12-15", "submitted", 99), report("2026-12-20", "published", 10)],
        ncrs: [], inspections: [], checklists: [],
      },
      new Date(ms("2026-12-22")),
    );
    expect(s.reports.map((r) => r.date)).toEqual(["2026-12-13", "2026-12-14"]);
    expect(s.manDays).toBe(95);
    expect(s.peakManpower).toBe(55);
    // Friday 18th is left out
    expect(s.missingDays).toEqual(["2026-12-15", "2026-12-16", "2026-12-17", "2026-12-19"]);
  });

  it("does not list future days as missing in the current week", () => {
    const s = summarizeWeek("2026-12-20", { reports: [], ncrs: [], inspections: [], checklists: [] }, new Date(ms("2026-12-21")));
    expect(s.missingDays).toEqual(["2026-12-20", "2026-12-21"]);
  });

  it("works out NCRs raised, closed, open and overdue as of the week's end", () => {
    const s = summarizeWeek(
      "2026-12-13",
      {
        reports: [],
        ncrs: [
          ncr(ms("2026-12-01"), undefined, "2026-12-10"), // old, overdue
          ncr(ms("2026-12-14"), ms("2026-12-16")), // raised and closed in week
          ncr(ms("2026-12-15")), // raised, still open
          ncr(ms("2026-12-10"), ms("2026-12-23")), // closed after the week: open at week end
          ncr(ms("2026-12-22")), // raised after the week: not counted
        ],
        inspections: [], checklists: [],
      },
      new Date(ms("2026-12-24")),
    );
    expect(s.ncrsRaised).toHaveLength(2);
    expect(s.ncrsClosed).toHaveLength(1);
    expect(s.ncrsOpen).toHaveLength(3);
    expect(s.ncrsOverdue).toHaveLength(1);
  });

  it("takes inspections by inspection date, or by schedule when not yet inspected", () => {
    const irs = [
      { ref: "IR-001", scheduledFor: "2026-12-10T09:00:00+03:00", inspectedAt: ms("2026-12-14"), result: "approved" },
      { ref: "IR-002", scheduledFor: "2026-12-16T09:00:00+03:00", result: undefined },
      { ref: "IR-003", scheduledFor: "2026-12-15T09:00:00+03:00", inspectedAt: ms("2026-12-15"), result: "rejected" },
      { ref: "IR-004", scheduledFor: "2026-12-22T09:00:00+03:00" },
    ] as unknown as Inspection[];
    const s = summarizeWeek("2026-12-13", { reports: [], ncrs: [], inspections: irs, checklists: [] }, new Date(ms("2026-12-24")));
    expect(s.inspections.map((i) => i.ref)).toEqual(["IR-001", "IR-002", "IR-003"]);
    expect([s.inspectionsApproved, s.inspectionsRejected]).toEqual([1, 1]);
  });
});
