"use client";
import Link from "next/link";
import { collection, doc, query, updateDoc, where } from "firebase/firestore";
import { useState } from "react";
import {
  checklistResultLabel, dualDate, inspectionResultLabel, inspectionStatusLabel, ncrOverdueDays, ncrStatusLabel, phaseLabel, reportStatusLabel,
  riyadhToday, severityLabel, t, totalManpower,
  type ChecklistRun, type DailyReport, type Inspection, type InspectionResult, type Ncr, type Photo as PhotoDoc, type Project,
} from "@sqc/shared";
import { NewChecklist } from "@/components/NewChecklist";
import { NewReport } from "@/components/NewReport";
import { Shell } from "@/components/Shell";
import { Badge, Button, Card, Empty, ErrorNote, Field, Photo, Progress, inputClass, statusTone } from "@/components/ui";
import { call, db, errorText } from "@/lib/firebase";
import { useDoc, useParam, useQuery } from "@/lib/hooks";
import { isManager, isStaff, useSession } from "@/lib/session";

type Tab = "reports" | "ncrs" | "inspections" | "checklists" | "photos";

export default function ProjectPage() {
  return (
    <Shell wide>
      <ProjectView />
    </Shell>
  );
}

function ProjectView() {
  const id = useParam("id");
  const { session } = useSession();
  const s = session!;
  const staff = isStaff(s.role);
  const project = useDoc<Project>(id ? `projects/${id}` : null);
  const [tab, setTab] = useState<Tab>("reports");

  const scoped = (c: string, extra: ReturnType<typeof where>[] = []) =>
    id
      ? staff
        ? query(collection(db, c), where("orgId", "==", s.orgId), where("projectId", "==", id), ...extra)
        : query(collection(db, c), where("clientIds", "array-contains", s.uid), where("projectId", "==", id), ...extra)
      : null;
  const reports = useQuery<DailyReport>(scoped("reports", staff ? [] : [where("status", "==", "published")]), [id, s.uid]);
  const ncrs = useQuery<Ncr>(scoped("ncrs"), [id, s.uid]);
  const irs = useQuery<Inspection>(scoped("inspections"), [id, s.uid]);
  const cls = useQuery<ChecklistRun>(scoped("checklists"), [id, s.uid]);
  const photos = useQuery<PhotoDoc>(scoped("photos", staff ? [] : [where("clientVisible", "==", true)]), [id, s.uid]);

  if (project.loading) return <Empty>جارٍ التحميل…</Empty>;
  if (!project.data) return <Empty>المشروع غير موجود أو ليس لديك صلاحية.</Empty>;
  const p = project.data;
  const sortedReports = [...reports.data].sort((a, b) => b.date.localeCompare(a.date));
  const sortedNcrs = [...ncrs.data].sort((a, b) => b.createdAt - a.createdAt);
  const sortedIrs = [...irs.data].sort((a, b) => b.createdAt - a.createdAt);
  const sortedCls = [...cls.data].sort((a, b) => b.createdAt - a.createdAt);

  const tabs: [Tab, string, number][] = [
    ["reports", "التقارير اليومية", reports.data.length],
    ["ncrs", "ملاحظات عدم المطابقة", ncrs.data.filter((n) => n.status !== "closed").length],
    ["inspections", "طلبات الفحص", irs.data.length],
    ["checklists", "قوائم الفحص", cls.data.length],
    ["photos", "الصور", photos.data.length],
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs text-gray-500">{p.code}</div>
            <h1 className="text-xl font-bold text-navy">{p.nameAr}</h1>
            <div className="mt-1 text-sm text-gray-600">{p.clientName} · {p.city}</div>
          </div>
          <div className="flex items-center gap-2">
            <Link href={`/weekly?id=${p.id}`} className="no-print rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-navy hover:bg-gray-50">التقرير الأسبوعي</Link>
            <Badge tone="navy">{t(phaseLabel, p.phase)}</Badge>
          </div>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div>
            <div className="mb-1 text-xs text-gray-500">نسبة الإنجاز</div>
            <Progress value={p.progress} />
            {isManager(s.role) && <ProgressEditor project={p} />}
          </div>
          <div className="text-sm"><div className="text-xs text-gray-500">البداية</div>{dualDate(p.startDate)}</div>
          <div className="text-sm"><div className="text-xs text-gray-500">النهاية المخططة</div>{dualDate(p.endDate)}</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-gray-200">
        {tabs.map(([k, label, n]) => (
          <button key={k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === k ? "border-navy font-semibold text-navy" : "border-transparent text-gray-500"}`}>
            {label} <span className="text-xs text-gray-400">({n})</span>
          </button>
        ))}
      </div>

      {tab === "reports" && (
        <div className="space-y-4">
        {staff && (s.role !== "engineer" || p.memberIds.includes(s.uid)) && <NewReport project={p} />}
        <Card>
          {sortedReports.length === 0 ? <Empty>لا توجد تقارير.</Empty> : (
            <table className="w-full text-sm">
              <thead className="text-xs text-gray-500"><tr><th className="py-2 text-right">التاريخ</th><th className="text-right">المهندس</th><th className="text-right">العمالة</th><th className="text-right">الحالة</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {sortedReports.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="py-2"><Link className="text-navy hover:underline" href={`/report?id=${r.id}`}>{r.date}</Link></td>
                    <td>{r.authorName}</td>
                    <td className="tabular-nums">{totalManpower(r.manpower)}</td>
                    <td><Badge tone={statusTone[r.status]}>{t(reportStatusLabel, r.status)}</Badge>{r.version > 0 && <span className="ms-2 text-xs text-gray-400">إصدار {r.version}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        </div>
      )}

      {tab === "ncrs" && (
        <div className="space-y-4">
          {staff && <NewNcr projectId={p.id} />}
          <Card>
            {sortedNcrs.length === 0 ? <Empty>لا توجد ملاحظات.</Empty> : (
              <ul className="divide-y divide-gray-100 text-sm">
                {sortedNcrs.map((n) => {
                  const late = ncrOverdueDays(n.dueDate, n.status);
                  return (
                    <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div>
                        <Link href={`/ncr?id=${n.id}`} className="font-medium text-navy hover:underline">{n.ref} · {n.title}</Link>
                        <div className="text-xs text-gray-500">{n.location} · المسؤول: {n.responsibleParty} · المهلة {n.dueDate}</div>
                      </div>
                      <div className="flex gap-2">
                        <Badge tone={statusTone[n.severity]}>{t(severityLabel, n.severity)}</Badge>
                        <Badge tone={statusTone[n.status]}>{t(ncrStatusLabel, n.status)}</Badge>
                        {late > 0 && <Badge tone="red">متأخرة {late} يوم</Badge>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === "inspections" && (
        <div className="space-y-4">
          {staff && <NewInspection projectId={p.id} />}
          <Card>
            {sortedIrs.length === 0 ? <Empty>لا توجد طلبات فحص.</Empty> : (
              <ul className="divide-y divide-gray-100 text-sm">
                {sortedIrs.map((i) => <InspectionRow key={i.id} ir={i} canRecord={staff} />)}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === "checklists" && (
        <div className="space-y-4">
          {staff && (s.role !== "engineer" || p.memberIds.includes(s.uid)) && <NewChecklist projectId={p.id} />}
          <Card>
            {sortedCls.length === 0 ? <Empty>لا توجد قوائم فحص.</Empty> : (
              <ul className="divide-y divide-gray-100 text-sm">
                {sortedCls.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <Link href={`/checklist?id=${c.id}`} className="font-medium text-navy hover:underline">{c.ref} · {c.title}</Link>
                      <div className="text-xs text-gray-500">{c.area} · {c.createdByName}{c.note ? ` · ${c.note}` : ""}</div>
                    </div>
                    <Badge tone={c.result === "pass" ? "green" : "red"}>{t(checklistResultLabel, c.result)}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === "photos" && (
        <Card>
          {photos.data.length === 0 ? <Empty>لا توجد صور.</Empty> : (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {photos.data.map((ph) => <Photo key={ph.id} path={ph.storagePath} caption={ph.caption} />)}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

function ProgressEditor({ project }: { project: Project }) {
  const [v, setV] = useState(String(project.progress));
  const [err, setErr] = useState<string | null>(null);
  async function save() {
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0 || n > 100) return setErr("أدخل رقمًا من 0 إلى 100");
    try {
      await updateDoc(doc(db, "projects", project.id), { progress: Math.round(n) });
      setErr(null);
    } catch (e) {
      setErr(errorText(e));
    }
  }
  return (
    <div className="no-print mt-2 flex items-center gap-2">
      <input className={`${inputClass} w-20`} value={v} onChange={(e) => setV(e.target.value)} inputMode="numeric" />
      <Button variant="secondary" onClick={save}>تحديث</Button>
      {err && <span className="text-xs text-red-700">{err}</span>}
    </div>
  );
}

function NewNcr({ projectId }: { projectId: string }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: "", description: "", severity: "minor", location: "", responsibleParty: "المقاول الرئيسي", dueDate: riyadhToday() });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!open) return <Button onClick={() => setOpen(true)}>+ ملاحظة عدم مطابقة</Button>;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await call("createNcr", { projectId, ...f, photoIds: [] });
      setOpen(false);
      setErr(null);
    } catch (e2) {
      setErr(errorText(e2));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title="ملاحظة عدم مطابقة جديدة">
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
        <Field label="العنوان"><input className={inputClass} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required /></Field>
        <Field label="الموقع"><input className={inputClass} value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} required /></Field>
        <Field label="الخطورة">
          <select className={inputClass} value={f.severity} onChange={(e) => setF({ ...f, severity: e.target.value })}>
            {(["minor", "major", "critical"] as const).map((k) => <option key={k} value={k}>{t(severityLabel, k)}</option>)}
          </select>
        </Field>
        <Field label="المهلة"><input type="date" className={inputClass} value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} required /></Field>
        <Field label="الجهة المسؤولة"><input className={inputClass} value={f.responsibleParty} onChange={(e) => setF({ ...f, responsibleParty: e.target.value })} required /></Field>
        <div className="md:col-span-2"><Field label="الوصف"><textarea rows={3} className={inputClass} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} required /></Field></div>
        <div className="md:col-span-2"><ErrorNote>{err}</ErrorNote></div>
        <div className="flex gap-2 md:col-span-2"><Button disabled={busy}>حفظ</Button><Button type="button" variant="secondary" onClick={() => setOpen(false)}>إلغاء</Button></div>
      </form>
    </Card>
  );
}

function NewInspection({ projectId }: { projectId: string }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ activity: "", area: "", requestedBy: "المقاول الرئيسي", scheduledFor: `${riyadhToday()}T09:00` });
  const [err, setErr] = useState<string | null>(null);
  if (!open) return <Button onClick={() => setOpen(true)}>+ طلب فحص</Button>;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await call("createInspection", { projectId, ...f, scheduledFor: `${f.scheduledFor}:00+03:00` });
      setOpen(false);
    } catch (e2) {
      setErr(errorText(e2));
    }
  }
  return (
    <Card title="طلب فحص جديد">
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
        <Field label="النشاط"><input className={inputClass} value={f.activity} onChange={(e) => setF({ ...f, activity: e.target.value })} required /></Field>
        <Field label="المنطقة"><input className={inputClass} value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} required /></Field>
        <Field label="مقدم الطلب"><input className={inputClass} value={f.requestedBy} onChange={(e) => setF({ ...f, requestedBy: e.target.value })} required /></Field>
        <Field label="الموعد"><input type="datetime-local" className={inputClass} value={f.scheduledFor} onChange={(e) => setF({ ...f, scheduledFor: e.target.value })} required /></Field>
        <div className="md:col-span-2"><ErrorNote>{err}</ErrorNote></div>
        <div className="flex gap-2 md:col-span-2"><Button>حفظ</Button><Button type="button" variant="secondary" onClick={() => setOpen(false)}>إلغاء</Button></div>
      </form>
    </Card>
  );
}

function InspectionRow({ ir, canRecord }: { ir: Inspection; canRecord: boolean }) {
  const [result, setResult] = useState<InspectionResult>("approved");
  const [comments, setComments] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const pending = ir.status === "scheduled" || ir.status === "requested" || ir.status === "reinspection";
  async function record() {
    try {
      await call("recordInspection", { inspectionId: ir.id, result, comments: comments || undefined });
      setErr(null);
    } catch (e) {
      setErr(errorText(e));
    }
  }
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-medium text-navy">{ir.ref} · {ir.activity}</div>
          <div className="text-xs text-gray-500">{ir.area} · {ir.requestedBy} · {ir.scheduledFor.slice(0, 16).replace("T", " ")}</div>
          {ir.result && <div className="mt-1 text-xs text-gray-700">النتيجة: {t(inspectionResultLabel, ir.result)}{ir.comments ? ` · ${ir.comments}` : ""}</div>}
        </div>
        <Badge tone={statusTone[ir.status]}>{t(inspectionStatusLabel, ir.status)}</Badge>
      </div>
      {canRecord && pending && (
        <div className="no-print mt-2 flex flex-wrap items-center gap-2">
          <select className={`${inputClass} w-44`} value={result} onChange={(e) => setResult(e.target.value as InspectionResult)}>
            {(["approved", "approved_with_comments", "rejected"] as const).map((k) => <option key={k} value={k}>{t(inspectionResultLabel, k)}</option>)}
          </select>
          <input className={`${inputClass} flex-1`} placeholder="الملاحظات (مطلوبة إذا لم يكن مقبولًا)" value={comments} onChange={(e) => setComments(e.target.value)} />
          <Button variant="secondary" onClick={record}>تسجيل النتيجة</Button>
          {err && <span className="w-full text-xs text-red-700">{err}</span>}
        </div>
      )}
    </li>
  );
}
