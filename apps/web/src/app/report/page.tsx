"use client";
import Link from "next/link";
import { useState } from "react";
import {
  dualDate, reportActionLabel, reportActionsFor, reportStatusLabel, t, totalManpower, weatherLabel,
  type DailyReport, type Photo as PhotoDoc, type Project, type ReportAction,
} from "@sqc/shared";
import { Shell } from "@/components/Shell";
import { Badge, Button, Empty, ErrorNote, Photo, inputClass, statusTone } from "@/components/ui";
import { call, errorText } from "@/lib/firebase";
import { useDoc, useParam } from "@/lib/hooks";
import { useSession } from "@/lib/session";

export default function ReportPage() {
  return (
    <Shell>
      <ReportView />
    </Shell>
  );
}

function ReportView() {
  const id = useParam("id");
  const { session } = useSession();
  const s = session!;
  const report = useDoc<DailyReport>(id ? `reports/${id}` : null);
  const project = useDoc<Project>(report.data ? `projects/${report.data.projectId}` : null);
  if (report.loading) return <Empty>جارٍ التحميل…</Empty>;
  if (!report.data) return <Empty>التقرير غير موجود أو ليس لديك صلاحية.</Empty>;
  const r = report.data;
  const p = project.data;
  const actions = reportActionsFor(r.status, s.role).filter((a) => a !== "submit" || r.authorId === s.uid || s.role !== "engineer");

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href={p ? `/project?id=${p.id}` : "/"} className="text-sm text-navy hover:underline">← العودة للمشروع</Link>
        <div className="flex items-center gap-2">
          <Badge tone={statusTone[r.status]}>{t(reportStatusLabel, r.status)}</Badge>
          <Button variant="secondary" onClick={() => window.print()}>طباعة / حفظ PDF</Button>
        </div>
      </div>
      {r.reviewNote && r.status === "returned" && (
        <div className="no-print rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">ملاحظة المراجع: {r.reviewNote}</div>
      )}
      {actions.length > 0 && <Actions report={r} actions={actions} />}

      <article className="print-page rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
        <header className="flex items-start justify-between border-b-2 border-navy pb-4">
          <div>
            <div className="text-lg font-bold text-navy">التقرير اليومي للإشراف</div>
            <div className="text-sm text-gray-600">Daily Site Supervision Report</div>
          </div>
          <div className="text-left">
            <span className="rounded-md bg-navy px-2 py-1 text-sm font-bold text-white">SQC</span>
            <div className="mt-1 text-xs text-gray-500">SQC Consultants · Riyadh</div>
          </div>
        </header>

        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm md:grid-cols-3">
          <Info label="المشروع" value={p ? `${p.nameAr} (${p.code})` : "…"} />
          <Info label="المالك" value={p?.clientName ?? "…"} />
          <Info label="التاريخ" value={dualDate(r.date)} />
          <Info label="مهندس الإشراف" value={r.authorName} />
          <Info label="الطقس" value={`${t(weatherLabel, r.weather)}${r.temperatureC != null ? ` · ${r.temperatureC}°` : ""}`} />
          <Info label="إجمالي العمالة" value={String(totalManpower(r.manpower))} />
        </dl>

        <Section title="العمالة في الموقع">
          {r.manpower.length === 0 ? <p className="text-sm text-gray-500">لا يوجد.</p> : (
            <table className="w-full text-sm">
              <thead><tr className="bg-navy-soft text-navy"><th className="p-2 text-right">المهنة</th><th className="p-2 text-right">العدد</th></tr></thead>
              <tbody>{r.manpower.map((m, i) => <tr key={i} className="border-b border-gray-100"><td className="p-2">{m.trade}</td><td className="p-2 tabular-nums">{m.count}</td></tr>)}</tbody>
            </table>
          )}
        </Section>
        <Section title="المعدات">
          <p className="text-sm">{r.equipment.length ? r.equipment.join("، ") : "لا يوجد."}</p>
        </Section>
        <Section title="الأعمال المنفذة">
          <p className="whitespace-pre-wrap text-sm leading-7">{r.worksDone}</p>
        </Section>
        <Section title="الملاحظات والمعوقات">
          <p className="whitespace-pre-wrap text-sm leading-7">{r.issues || "لا يوجد."}</p>
        </Section>
        {r.photoIds.length > 0 && (
          <Section title="الصور">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {r.photoIds.map((pid) => <ReportPhoto key={pid} id={pid} />)}
            </div>
          </Section>
        )}
        <footer className="mt-8 border-t border-gray-200 pt-3 text-xs text-gray-500">
          {r.status === "published" ? (
            <>الإصدار {r.version} · نُشر {r.publishedAt ? new Date(r.publishedAt).toLocaleString("ar-SA", { timeZone: "Asia/Riyadh" }) : ""} · البصمة الرقمية <span dir="ltr" className="font-mono">{r.contentHash?.slice(0, 16)}…</span></>
          ) : (
            <>نسخة غير معتمدة للعميل ({t(reportStatusLabel, r.status)})</>
          )}
        </footer>
      </article>
    </div>
  );
}

function ReportPhoto({ id }: { id: string }) {
  const ph = useDoc<PhotoDoc>(`photos/${id}`);
  if (!ph.data) return <div className="aspect-[4/3] rounded-lg bg-gray-100" />;
  return <Photo path={ph.data.storagePath} caption={ph.data.caption} />;
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 break-inside-avoid">
      <h3 className="mb-2 border-r-4 border-sand pr-2 text-sm font-semibold text-navy">{title}</h3>
      {children}
    </section>
  );
}

function Actions({ report, actions }: { report: DailyReport; actions: ReportAction[] }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function run(action: ReportAction) {
    setBusy(true);
    setErr(null);
    try {
      await call("reportAction", { reportId: report.id, action, note: note || undefined });
      setNote("");
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const needsNote = actions.some((a) => a === "return" || a === "reopen");
  return (
    <div className="no-print space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4">
      {needsNote && <input className={inputClass} placeholder="ملاحظة للمهندس (مطلوبة عند الإعادة)" value={note} onChange={(e) => setNote(e.target.value)} />}
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <Button key={a} disabled={busy} variant={a === "return" || a === "reopen" ? "danger" : a === "publish" ? "primary" : "secondary"} onClick={() => run(a)}>
            {t(reportActionLabel, a)}
          </Button>
        ))}
      </div>
      <ErrorNote>{err}</ErrorNote>
    </div>
  );
}
