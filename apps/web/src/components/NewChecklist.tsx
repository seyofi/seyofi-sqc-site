"use client";
import { useState } from "react";
import { CHECKLIST_ANSWERS, CHECKLIST_TEMPLATES, checklistAnswerLabel, checklistTemplate, type ChecklistAnswer } from "@sqc/shared";
import { Button, Card, ErrorNote, Field, inputClass } from "@/components/ui";
import { call, errorText } from "@/lib/firebase";

const onClass: Record<ChecklistAnswer, string> = {
  pass: "border-emerald-600 bg-emerald-600 text-white",
  fail: "border-red-600 bg-red-600 text-white",
  na: "border-gray-500 bg-gray-500 text-white",
};

/** Web form for filling a ready-made checklist. The field app has the same flow on the phone. */
export function NewChecklist({ projectId }: { projectId: string }) {
  const [open, setOpen] = useState(false);
  const [templateId, setTemplateId] = useState(CHECKLIST_TEMPLATES[0].id);
  const [area, setArea] = useState("");
  const [answers, setAnswers] = useState<Record<string, ChecklistAnswer>>({});
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!open) return <Button onClick={() => setOpen(true)}>+ قائمة فحص</Button>;
  const template = checklistTemplate(templateId)!;
  const answered = template.items.filter((i) => answers[i.id]).length;
  const fails = template.items.filter((i) => answers[i.id] === "fail").length;

  function reset() {
    setOpen(false);
    setArea("");
    setAnswers({});
    setNote("");
    setErr(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (answered < template.items.length) return setErr(`باقي ${template.items.length - answered} بند بدون إجابة.`);
    if (fails > 0 && !note.trim()) return setErr("اكتب ملاحظة توضح البنود غير المطابقة.");
    setBusy(true);
    try {
      await call("submitChecklist", { projectId, templateId, area, answers, note, photoIds: [] });
      reset();
    } catch (e2) {
      setErr(errorText(e2));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="قائمة فحص جديدة">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="القائمة">
            <select className={inputClass} value={templateId} onChange={(e) => { setTemplateId(e.target.value); setAnswers({}); }}>
              {CHECKLIST_TEMPLATES.map((tpl) => <option key={tpl.id} value={tpl.id}>{tpl.ar}</option>)}
            </select>
          </Field>
          <Field label="المنطقة أو العنصر"><input className={inputClass} value={area} onChange={(e) => setArea(e.target.value)} placeholder="مثال: بلاطة الدور الثالث" required /></Field>
        </div>
        <ol className="divide-y divide-gray-100 rounded-lg border border-gray-200">
          {template.items.map((item, n) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
              <span>{n + 1}. {item.ar}</span>
              <span className="flex gap-1">
                {CHECKLIST_ANSWERS.map((a) => (
                  <button
                    type="button"
                    key={a}
                    onClick={() => setAnswers((prev) => ({ ...prev, [item.id]: a }))}
                    className={`rounded-full border px-3 py-1 text-xs ${answers[item.id] === a ? onClass[a] : "border-gray-300 bg-white text-gray-700"}`}
                  >
                    {checklistAnswerLabel[a].ar}
                  </button>
                ))}
              </span>
            </li>
          ))}
        </ol>
        <div className="text-xs text-gray-500">تمت الإجابة على {answered} من {template.items.length}{fails > 0 ? ` · غير مطابق ${fails}` : ""}</div>
        <Field label={fails > 0 ? "الملاحظات (مطلوبة)" : "الملاحظات"}><textarea rows={2} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <ErrorNote>{err}</ErrorNote>
        <div className="flex gap-2"><Button disabled={busy}>حفظ القائمة</Button><Button type="button" variant="secondary" onClick={reset}>إلغاء</Button></div>
      </form>
    </Card>
  );
}
