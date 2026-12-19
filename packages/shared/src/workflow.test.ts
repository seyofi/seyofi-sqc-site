import { describe, expect, it } from "vitest";
import {
  WorkflowError,
  formatRef,
  ncrActionsFor,
  ncrOverdueDays,
  nextNcrStatus,
  nextReportStatus,
  reportActionsFor,
  reportDraftSchema,
  totalManpower,
  dualDate,
  riyadhToday,
} from "./index";

describe("report workflow", () => {
  it("runs the happy path draft -> submitted -> approved -> published", () => {
    let s = nextReportStatus("draft", "submit", "engineer");
    expect(s).toBe("submitted");
    s = nextReportStatus(s, "approve", "pm");
    expect(s).toBe("approved");
    s = nextReportStatus(s, "publish", "pm");
    expect(s).toBe("published");
  });

  it("does not let an engineer approve or publish", () => {
    expect(() => nextReportStatus("submitted", "approve", "engineer")).toThrow(WorkflowError);
    expect(() => nextReportStatus("approved", "publish", "engineer")).toThrow(/cannot publish/);
  });

  it("does not let a client do anything", () => {
    expect(reportActionsFor("submitted", "client")).toEqual([]);
    expect(ncrActionsFor("open", "client")).toEqual([]);
  });

  it("cannot publish a report that was never approved", () => {
    expect(() => nextReportStatus("submitted", "publish", "pm")).toThrow(/from submitted/);
  });

  it("requires a note to return a report", () => {
    expect(() => nextReportStatus("submitted", "return", "pm")).toThrow(/note/);
    expect(nextReportStatus("submitted", "return", "pm", "Add rebar photos")).toBe("returned");
  });

  it("lets the engineer resubmit a returned report", () => {
    expect(reportActionsFor("returned", "engineer")).toEqual(["submit"]);
  });
});

describe("NCR workflow", () => {
  it("closes only after verification", () => {
    let s = nextNcrStatus("open", "send_to_contractor", "engineer");
    s = nextNcrStatus(s, "contractor_done", "engineer");
    expect(s).toBe("awaiting_verification");
    expect(nextNcrStatus(s, "verify_close", "engineer")).toBe("closed");
    expect(() => nextNcrStatus("awaiting_action", "verify_close", "engineer")).toThrow(WorkflowError);
  });

  it("needs a note to reject a fix, and only PM or admin can reopen", () => {
    expect(() => nextNcrStatus("awaiting_verification", "reject_fix", "engineer")).toThrow(/note/);
    expect(() => nextNcrStatus("closed", "reopen", "engineer", "cracks again")).toThrow(/cannot reopen/);
    expect(nextNcrStatus("closed", "reopen", "pm", "cracks again")).toBe("open");
  });

  it("counts overdue days and ignores closed NCRs", () => {
    const today = new Date("2026-12-20T10:00:00Z");
    expect(ncrOverdueDays("2026-12-18", "open", today)).toBe(2);
    expect(ncrOverdueDays("2026-12-25", "open", today)).toBe(0);
    expect(ncrOverdueDays("2026-12-01", "closed", today)).toBe(0);
  });
});

describe("helpers", () => {
  it("formats refs", () => {
    expect(formatRef("NCR", 7)).toBe("NCR-007");
    expect(formatRef("IR", 123)).toBe("IR-123");
  });

  it("sums manpower", () => {
    expect(totalManpower([{ count: 4 }, { count: 10 }])).toBe(14);
  });

  it("validates a report draft", () => {
    const ok = reportDraftSchema.safeParse({
      projectId: "p1",
      date: "2026-12-19",
      weather: "sunny",
      manpower: [{ trade: "Steel fixers", count: 8 }],
      equipment: ["Tower crane"],
      worksDone: "Rebar fixing for slab level 2",
      issues: "",
      photoIds: [],
    });
    expect(ok.success).toBe(true);
    const bad = reportDraftSchema.safeParse({ projectId: "p1", date: "19/12/2026" });
    expect(bad.success).toBe(false);
  });

  it("shows Gregorian and Hijri dates", () => {
    const s = dualDate("2026-12-19", "en");
    expect(s).toContain("2026");
    expect(s).toContain("·");
    expect(riyadhToday(new Date("2026-12-19T22:30:00Z"))).toBe("2026-12-20");
  });
});
