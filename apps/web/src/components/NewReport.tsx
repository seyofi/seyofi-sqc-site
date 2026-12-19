"use client";
import { collection, doc, setDoc } from "firebase/firestore";
import { ref, uploadBytes } from "firebase/storage";
import { useState } from "react";
import { WEATHER, photoPath, reportDraftSchema, riyadhToday, t, weatherLabel, type Project, type Weather } from "@sqc/shared";
import { call, db, errorText, storage } from "@/lib/firebase";
import { navigate } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { Button, Card, ErrorNote, Field, inputClass } from "./ui";

/** Daily report form for the web. Engineers usually use the phone app; this covers office days. */
export function NewReport({ project }: { project: Project }) {
  const { session } = useSession();
  const s = session!;
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ date: riyadhToday(), weather: "sunny" as Weather, temperature: "", equipment: "", worksDone: "", issues: "" });
  const [lines, setLines] = useState([{ trade: "", count: "" }]);
  const [files, setFiles] = useState<File[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!open) return <Button onClick={() => setOpen(true)}>+ تقرير يومي</Button>;

  async function save(submit: boolean) {
    setErr(null);
    const temp = f.temperature.trim() ? Number(f.temperature) : undefined;
    const draft = {
      projectId: project.id,
      date: f.date,
      weather: f.weather,
      ...(temp != null && Number.isFinite(temp) ? { temperatureC: temp } : {}),
      manpower: lines.filter((l) => l.trade.trim()).map((l) => ({ trade: l.trade.trim(), count: Number(l.count) || 0 })),
      equipment: f.equipment.split(/[،,\n]/).map((x) => x.trim()).filter(Boolean),
      worksDone: f.worksDone,
      issues: f.issues,
      photoIds: [] as string[],
    };
    const parsed = reportDraftSchema.safeParse(draft);
    if (!parsed.success) return setErr("أكمل الحقول: " + parsed.error.issues.map((i) => i.path.join(".")).join("، "));
    setBusy(true);
    try {
      for (const file of files) {
        if (file.size > 8 * 1024 * 1024) throw new Error(`الصورة ${file.name} أكبر من 8 ميجابايت.`);
        const pRef = doc(collection(db, "photos"));
        const path = photoPath(s.orgId, project.id, pRef.id);
        await uploadBytes(ref(storage, path), file, { contentType: file.type || "image/jpeg" });
        await setDoc(pRef, {
          id: pRef.id, orgId: s.orgId, projectId: project.id, storagePath: path, caption: file.name.replace(/\.[^.]+$/, ""),
          takenAt: Date.now(), takenBy: s.uid, clientIds: project.clientIds, clientVisible: false,
        });
        parsed.data.photoIds.push(pRef.id);
      }
      const rRef = doc(collection(db, "reports"));
      const now = Date.now();
      await setDoc(rRef, {
        id: rRef.id, orgId: s.orgId, authorId: s.uid, authorName: s.name, clientIds: project.clientIds,
        status: "draft", version: 0, createdAt: now, updatedAt: now, ...parsed.data,
      });
      if (submit) await call("reportAction", { reportId: rRef.id, action: "submit" });
      navigate(`/report?id=${rRef.id}`);
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="تقرير يومي جديد">
      <div className="grid gap-3 md:grid-cols-3">
        <Field label="التاريخ"><input type="date" className={inputClass} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="الطقس">
          <select className={inputClass} value={f.weather} onChange={(e) => setF({ ...f, weather: e.target.value as Weather })}>
            {WEATHER.map((w) => <option key={w} value={w}>{t(weatherLabel, w)}</option>)}
          </select>
        </Field>
        <Field label="درجة الحرارة (اختياري)"><input className={inputClass} inputMode="numeric" value={f.temperature} onChange={(e) => setF({ ...f, temperature: e.target.value })} /></Field>
      </div>
      <div className="mt-4 space-y-2">
        <div className="text-sm font-medium text-gray-700">العمالة</div>
        {lines.map((l, i) => (
          <div key={i} className="flex gap-2">
            <input className={inputClass} placeholder="المهنة" value={l.trade} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, trade: e.target.value } : x)))} />
            <input className={`${inputClass} w-24`} placeholder="العدد" inputMode="numeric" value={l.count} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, count: e.target.value } : x)))} />
          </div>
        ))}
        <button type="button" className="text-sm text-navy underline" onClick={() => setLines([...lines, { trade: "", count: "" }])}>+ إضافة مهنة</button>
      </div>
      <div className="mt-4 grid gap-3">
        <Field label="المعدات (افصل بفاصلة)"><input className={inputClass} value={f.equipment} onChange={(e) => setF({ ...f, equipment: e.target.value })} /></Field>
        <Field label="الأعمال المنفذة"><textarea rows={3} className={inputClass} value={f.worksDone} onChange={(e) => setF({ ...f, worksDone: e.target.value })} /></Field>
        <Field label="الملاحظات والمعوقات"><textarea rows={2} className={inputClass} value={f.issues} onChange={(e) => setF({ ...f, issues: e.target.value })} /></Field>
        <Field label={`الصور (${files.length})`}>
          <input type="file" accept="image/*" multiple className="text-sm" onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
        </Field>
      </div>
      <div className="mt-3"><ErrorNote>{err}</ErrorNote></div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => save(true)}>حفظ وإرسال للاعتماد</Button>
        <Button variant="secondary" disabled={busy} onClick={() => save(false)}>حفظ مسودة</Button>
        <Button variant="secondary" disabled={busy} onClick={() => setOpen(false)}>إلغاء</Button>
      </div>
    </Card>
  );
}
