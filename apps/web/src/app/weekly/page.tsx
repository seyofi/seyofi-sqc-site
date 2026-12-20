"use client";
import Link from "next/link";
import { collection, query, where } from "firebase/firestore";
import {
  checklistResultLabel, dualDate, inspectionResultLabel, inspectionStatusLabel, ncrStatusLabel, riyadhDate, riyadhToday,
  severityLabel, shiftWeek, summarizeWeek, t, totalManpower, weatherLabel, weekOf,
  type ChecklistRun, type DailyReport, type Inspection, type Ncr, type Photo as PhotoDoc, type Project,
} from "@sqc/shared";
import { Shell } from "@/components/Shell";
import { Button, Empty, Photo } from "@/components/ui";
import { db } from "@/lib/firebase";
import { useDoc, useParam, useQuery } from "@/lib/hooks";
import { navigate } from "@/lib/nav";
import { isStaff, useSession } from "@/lib/session";

export default function WeeklyPage() {
  return (
    <Shell>
      <WeeklyView />
    </Shell>
  );
}

const dayName = (iso: string) => new Intl.DateTimeFormat("ar-SA", { weekday: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
const short = (s: string, n = 140) => (s.length > n ? `${s.slice(0, n)}…` : s);

function WeeklyView() {
  const id = useParam("id");
  const weekParam = useParam("week");
  const { session } = useSession();
  const s = session!;
  const staff = isStaff(s.role);
  const today = riyadhToday();
  const project = useDoc<Project>(id ? `projects/${id}` : null);

  const scoped = (c: string, extra: ReturnType<typeof where>[] = []) =>
    id
      ? staff
        ? query(collection(db, c), where("orgId", "==", s.orgId), where("projectId", "==", id), ...extra)
        : query(collection(db, c), where("clientIds", "array-contains", s.uid), where("projectId", "==", id), ...extra)
      : null;
  // the weekly report is a client document, so it reads published reports only, for staff too
  const reports = useQuery<DailyReport>(scoped("reports", [where("status", "==", "published")]), [id, s.uid]);
  const ncrs = useQuery<Ncr>(scoped("ncrs"), [id, s.uid]);
  const irs = useQuery<Inspection>(scoped("inspections"), [id, s.uid]);
  const cls = useQuery<ChecklistRun>(scoped("checklists"), [id, s.uid]);
  const photos = useQuery<PhotoDoc>(scoped("photos", [where("clientVisible", "==", true)]), [id, s.uid]);

  if (project.loading) return <Empty>جارٍ التحميل…</Empty>;
  if (!project.data) return <Empty>المشروع غير موجود أو ليس لديك صلاحية.</Empty>;
  const p = project.data;
  // with no week chosen, open the week of the latest published report (usually last week on a Sunday)
  const latest = reports.data.reduce<string | null>((m, r) => (!m || r.date > m ? r.date : m), null);
  const week = weekOf(weekParam ?? latest ?? today);
  const sum = summarizeWeek(week.start, { reports: reports.data, ncrs: ncrs.data, inspections: irs.data, checklists: cls.data });
  const weekPhotoIds = new Set(sum.reports.flatMap((r) => r.photoIds));
  const weekPhotos = photos.data.filter((ph) => weekPhotoIds.has(ph.id)).slice(0, 9);
  const go = (start: string) => navigate(`/weekly?id=${p.id}&week=${start}`);
  const isFuture = week.start > today;

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href={`/project?id=${p.id}`} className="text-sm text-navy hover:underline">← العودة للمشروع</Link>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => go(shiftWeek(week.start, -1))}>الأسبوع السابق</Button>
          <Button variant="secondary" disabled={shiftWeek(week.start, 1) > today} onClick={() => go(shiftWeek(week.start, 1))}>الأسبوع التالي</Button>
          <Button onClick={() => window.print()}>طباعة / حفظ PDF</Button>
        </div>
      </div>
      {staff && (
        <p className="no-print rounded-lg bg-navy-soft px-4 py-2 text-xs text-navy">
          هذا ما يراه العميل: التقارير المنشورة فقط. التقارير المسودة أو التي بانتظار الاعتماد لا تظهر هنا.
        </p>
      )}

      <article className="print-page rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
        <header className="flex items-start justify-between border-b-2 border-navy pb-4">
          <div>
            <div className="text-lg font-bold text-navy">التقرير الأسبوعي للإشراف</div>
            <div className="text-sm text-gray-600">Weekly Site Supervision Report</div>
          </div>
          <div className="text-left">
            <span className="rounded-md bg-navy px-2 py-1 text-sm font-bold text-white">SQC</span>
            <div className="mt-1 text-xs text-gray-500">SQC Consultants · Riyadh</div>
          </div>
        </header>

        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm md:grid-cols-3">
          <Info label="المشروع" value={`${p.nameAr} (${p.code})`} />
          <Info label="المالك" value={p.clientName} />
          <Info label="نسبة الإنجاز الحالية" value={`${p.progress}%`} />
          <Info label="من" value={dualDate(sum.start)} />
          <Info label="إلى" value={dualDate(sum.end)} />
          <Info label="تاريخ الإصدار" value={dualDate(today)} />
        </dl>

        {isFuture ? <Empty>هذا الأسبوع لم يبدأ بعد.</Empty> : (
          <>
            <section className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
              <Kpi label="تقارير يومية منشورة" value={sum.reports.length} note={sum.missingDays.length ? `${sum.missingDays.length} يوم عمل بدون تقرير` : "كل أيام العمل"} warn={sum.missingDays.length > 0} />
              <Kpi label="عمالة (عامل × يوم)" value={sum.manDays} note={`أعلى يوم ${sum.peakManpower} عامل`} />
              <Kpi label="ملاحظات مفتوحة" value={sum.ncrsOpen.length} note={`جديدة ${sum.ncrsRaised.length} · أُغلقت ${sum.ncrsClosed.length}${sum.ncrsOverdue.length ? ` · متأخرة ${sum.ncrsOverdue.length}` : ""}`} warn={sum.ncrsOverdue.length > 0} />
              <Kpi label="فحوصات وقوائم" value={sum.inspections.length + sum.checklists.length} note={`مقبول ${sum.inspectionsApproved} · مرفوض ${sum.inspectionsRejected} · قوائم غير مطابقة ${sum.checklistsFailed}`} warn={sum.inspectionsRejected + sum.checklistsFailed > 0} />
            </section>

            <Section title="الأعمال المنفذة خلال الأسبوع">
              {sum.reports.length === 0 ? <p className="text-sm text-gray-500">لا توجد تقارير منشورة لهذا الأسبوع.</p> : (
                <table className="w-full text-sm">
                  <thead><tr className="bg-navy-soft text-navy"><th className="p-2 text-right">اليوم</th><th className="p-2 text-right">الطقس</th><th className="p-2 text-right">العمالة</th><th className="p-2 text-right">الأعمال</th></tr></thead>
                  <tbody>
                    {sum.reports.map((r) => (
                      <tr key={r.id} className="border-b border-gray-100 align-top">
                        <td className="whitespace-nowrap p-2"><Link href={`/report?id=${r.id}`} className="text-navy hover:underline">{dayName(r.date)}<br /><span className="text-xs text-gray-500">{r.date}</span></Link></td>
                        <td className="p-2">{t(weatherLabel, r.weather)}</td>
                        <td className="p-2 tabular-nums">{totalManpower(r.manpower)}</td>
                        <td className="p-2 leading-6">{short(r.worksDone)}{r.issues ? <div className="mt-1 text-xs text-amber-800">ملاحظة: {short(r.issues, 100)}</div> : null}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {sum.missingDays.length > 0 && <p className="mt-2 text-xs text-gray-500">أيام بدون تقرير منشور: {sum.missingDays.map(dayName).join("، ")}</p>}
            </Section>

            <Section title="ملاحظات عدم المطابقة المفتوحة">
              {sum.ncrsOpen.length === 0 ? <p className="text-sm text-gray-500">لا توجد ملاحظات مفتوحة.</p> : (
                <table className="w-full text-sm">
                  <thead><tr className="bg-navy-soft text-navy"><th className="p-2 text-right">الرقم</th><th className="p-2 text-right">الملاحظة</th><th className="p-2 text-right">الخطورة</th><th className="p-2 text-right">المهلة</th><th className="p-2 text-right">الحالة</th></tr></thead>
                  <tbody>
                    {sum.ncrsOpen.map((n) => (
                      <tr key={n.id} className="border-b border-gray-100">
                        <td className="p-2 whitespace-nowrap">{n.ref}</td>
                        <td className="p-2">{n.title}<div className="text-xs text-gray-500">{n.location} · {n.responsibleParty}</div></td>
                        <td className="p-2">{t(severityLabel, n.severity)}</td>
                        <td className={`p-2 whitespace-nowrap ${sum.ncrsOverdue.includes(n) ? "font-semibold text-red-700" : ""}`}>{n.dueDate}</td>
                        <td className="p-2">{t(ncrStatusLabel, n.status)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {sum.ncrsClosed.length > 0 && <p className="mt-2 text-xs text-gray-500">أُغلقت هذا الأسبوع: {sum.ncrsClosed.map((n) => n.ref).join("، ")}</p>}
            </Section>

            <Section title="طلبات الفحص وقوائم الفحص">
              {sum.inspections.length + sum.checklists.length === 0 ? <p className="text-sm text-gray-500">لا توجد فحوصات هذا الأسبوع.</p> : (
                <table className="w-full text-sm">
                  <thead><tr className="bg-navy-soft text-navy"><th className="p-2 text-right">الرقم</th><th className="p-2 text-right">البند</th><th className="p-2 text-right">التاريخ</th><th className="p-2 text-right">النتيجة</th></tr></thead>
                  <tbody>
                    {sum.inspections.map((i) => (
                      <tr key={i.id} className="border-b border-gray-100">
                        <td className="p-2 whitespace-nowrap">{i.ref}</td>
                        <td className="p-2">{i.activity}<div className="text-xs text-gray-500">{i.area}{i.comments ? ` · ${i.comments}` : ""}</div></td>
                        <td className="p-2 whitespace-nowrap">{i.inspectedAt ? riyadhDate(i.inspectedAt) : i.scheduledFor.slice(0, 10)}</td>
                        <td className="p-2">{i.result ? t(inspectionResultLabel, i.result) : t(inspectionStatusLabel, i.status)}</td>
                      </tr>
                    ))}
                    {sum.checklists.map((c) => (
                      <tr key={c.id} className="border-b border-gray-100">
                        <td className="p-2 whitespace-nowrap"><Link href={`/checklist?id=${c.id}`} className="text-navy hover:underline">{c.ref}</Link></td>
                        <td className="p-2">{c.title}<div className="text-xs text-gray-500">{c.area}{c.note ? ` · ${c.note}` : ""}</div></td>
                        <td className="p-2 whitespace-nowrap">{riyadhDate(c.createdAt)}</td>
                        <td className={`p-2 ${c.result === "fail" ? "text-red-700" : ""}`}>{t(checklistResultLabel, c.result)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Section>

            {weekPhotos.length > 0 && (
              <Section title="صور من الموقع">
                <div className="grid grid-cols-3 gap-3">
                  {weekPhotos.map((ph) => <Photo key={ph.id} path={ph.storagePath} caption={ph.caption} />)}
                </div>
              </Section>
            )}
          </>
        )}

        <footer className="mt-8 border-t border-gray-200 pt-3 text-xs text-gray-500">
          يُبنى هذا التقرير من التقارير اليومية المعتمدة والمنشورة وسجل الملاحظات والفحوصات في نظام SQC Site.
        </footer>
      </article>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

function Kpi({ label, value, note, warn }: { label: string; value: number; note: string; warn?: boolean }) {
  return (
    <div className="rounded-lg border border-gray-200 p-3 break-inside-avoid">
      <div className="text-xs text-gray-500">{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums text-navy">{value}</div>
      <div className={`mt-1 text-xs ${warn ? "text-red-700" : "text-gray-500"}`}>{note}</div>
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
