import { describe, expect, it } from "vitest";
import { CHECKLIST_TEMPLATES, ChecklistError, checklistTemplate, evaluateChecklist, type ChecklistAnswer } from "./checklists";

const tpl = checklistTemplate("rebar")!;
const allPass = Object.fromEntries(tpl.items.map((i) => [i.id, "pass" as ChecklistAnswer]));

describe("checklists", () => {
  it("templates have unique ids and items", () => {
    expect(new Set(CHECKLIST_TEMPLATES.map((t) => t.id)).size).toBe(CHECKLIST_TEMPLATES.length);
    for (const t of CHECKLIST_TEMPLATES) {
      expect(t.items.length).toBeGreaterThan(0);
      expect(new Set(t.items.map((i) => i.id)).size).toBe(t.items.length);
    }
  });

  it("passes when nothing fails, N/A included", () => {
    expect(evaluateChecklist(tpl, { ...allPass, "mill-cert": "na" })).toEqual({ result: "pass", failed: [] });
  });

  it("fails with a note and lists the failed items", () => {
    expect(evaluateChecklist(tpl, { ...allPass, chairs: "fail" }, "زيادة الكراسي")).toEqual({ result: "fail", failed: ["chairs"] });
  });

  it("needs a note when an item fails", () => {
    expect(() => evaluateChecklist(tpl, { ...allPass, chairs: "fail" }, " ")).toThrow(ChecklistError);
  });

  it("needs an answer for every item and rejects unknown items", () => {
    const { chairs: _omit, ...missing } = allPass;
    expect(() => evaluateChecklist(tpl, missing)).toThrow(/no answer/);
    expect(() => evaluateChecklist(tpl, { ...allPass, extra: "pass" })).toThrow(/Unknown item/);
  });
});
