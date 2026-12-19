"use client";
import Link from "next/link";
import { collection, query, where } from "firebase/firestore";
import { ncrOverdueDays, phaseLabel, riyadhToday, t, type Inspection, type Ncr, type Project, type DailyReport } from "@sqc/shared";
import { Shell } from "@/components/Shell";
import { Badge, Card, Empty, Progress, Stat } from "@/components/ui";
import { db } from "@/lib/firebase";
import { useQuery } from "@/lib/hooks";
import { isStaff, useSession } from "@/lib/session";

export default function Home() {
  return (
    <Shell wide>
      <Dashboard />
    </Shell>
  );
}

function Dashboard() {
  const { session } = useSession();
  const s = session!;
  const staff = isStaff(s.role);
  const scope = (c: string) => (staff ? query(collection(db, c), where("orgId", "==", s.orgId)) : query(collection(db, c), where("clientIds", "array-contains", s.uid)));
  const projects = useQuery<Project>(scope("projects"), [s.uid]);
  const ncrs = useQuery<Ncr>(scope("ncrs"), [s.uid]);
  const irs = useQuery<Inspection>(scope("inspections"), [s.uid]);
  const pending = useQuery<DailyReport>(staff ? query(collection(db, "reports"), where("orgId", "==", s.orgId), where("status", "==", "submitted")) : null, [s.uid]);

  const openNcrs = ncrs.data.filter((n) => n.status !== "closed");
  const overdue = openNcrs.filter((n) => ncrOverdueDays(n.dueDate, n.status) > 0);
  const today = riyadhToday();
  const upcoming = irs.data.filter((i) => i.status === "scheduled" || i.status === "reinspection");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-navy">{staff ? "لوحة المتابعة" : "مشاريعي"}</h1>
        <p className="text-sm text-gray-500">اليوم {today}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="المشاريع النشطة" value={projects.data.filter((p) => p.phase !== "closed").length} />
        {staff && <Stat label="تقارير بانتظار الاعتماد" value={pending.data.length} tone={pending.data.length ? "amber" : "navy"} />}
        <Stat label="ملاحظات مفتوحة" value={openNcrs.length} tone={openNcrs.length ? "red" : "navy"} />
        <Stat label="ملاحظات متأخرة" value={overdue.length} tone={overdue.length ? "red" : "navy"} />
        {!staff && <Stat label="فحوصات قادمة" value={upcoming.length} />}
      </div>

      <Card title="المشاريع">
        {projects.loading ? <Empty>جارٍ التحميل…</Empty> : projects.data.length === 0 ? <Empty>لا توجد مشاريع بعد.</Empty> : (
          <div className="divide-y divide-gray-100">
            {projects.data.map((p) => {
              const open = openNcrs.filter((n) => n.projectId === p.id).length;
              return (
                <Link key={p.id} href={`/project?id=${p.id}`} className="grid grid-cols-1 gap-2 py-3 hover:bg-gray-50 md:grid-cols-[2fr_1fr_1.5fr_auto] md:items-center md:px-2">
                  <div>
                    <div className="font-medium text-navy">{p.nameAr}</div>
                    <div className="text-xs text-gray-500">{p.code} · {p.clientName} · {p.city}</div>
                  </div>
                  <div><Badge tone="navy">{t(phaseLabel, p.phase)}</Badge></div>
                  <Progress value={p.progress} />
                  <div className="text-xs text-gray-500">{open ? <Badge tone="red">{open} ملاحظة مفتوحة</Badge> : <Badge tone="green">لا ملاحظات مفتوحة</Badge>}</div>
                </Link>
              );
            })}
          </div>
        )}
      </Card>

      {staff && pending.data.length > 0 && (
        <Card title="تقارير بانتظار الاعتماد" action={<Link href="/review" className="text-sm text-navy underline">عرض الكل</Link>}>
          <ul className="divide-y divide-gray-100 text-sm">
            {pending.data.slice(0, 5).map((r) => (
              <li key={r.id} className="flex justify-between py-2">
                <Link href={`/report?id=${r.id}`} className="text-navy hover:underline">{r.date} · {r.authorName}</Link>
                <span className="text-gray-500">{projects.data.find((p) => p.id === r.projectId)?.code}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {overdue.length > 0 && (
        <Card title="ملاحظات متأخرة عن موعدها">
          <ul className="divide-y divide-gray-100 text-sm">
            {overdue.map((n) => (
              <li key={n.id} className="flex justify-between py-2">
                <Link href={`/ncr?id=${n.id}`} className="text-navy hover:underline">{n.ref} · {n.title}</Link>
                <Badge tone="red">متأخرة {ncrOverdueDays(n.dueDate, n.status)} يوم</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
