"use client";
import Link from "next/link";
import { collection, query, where } from "firebase/firestore";
import { reportStatusLabel, t, totalManpower, type DailyReport, type Project } from "@sqc/shared";
import { Shell } from "@/components/Shell";
import { Badge, Card, Empty, statusTone } from "@/components/ui";
import { db } from "@/lib/firebase";
import { useQuery } from "@/lib/hooks";
import { useSession } from "@/lib/session";

export default function ReviewPage() {
  return (
    <Shell>
      <Review />
    </Shell>
  );
}

function Review() {
  const { session } = useSession();
  const s = session!;
  const reports = useQuery<DailyReport>(query(collection(db, "reports"), where("orgId", "==", s.orgId), where("status", "in", ["submitted", "approved"])), [s.uid]);
  const projects = useQuery<Project>(query(collection(db, "projects"), where("orgId", "==", s.orgId)), [s.uid]);
  const rows = [...reports.data].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <Card title="تقارير بانتظار الاعتماد أو النشر">
      {reports.loading ? <Empty>جارٍ التحميل…</Empty> : rows.length === 0 ? <Empty>لا توجد تقارير بانتظارك.</Empty> : (
        <table className="w-full text-sm">
          <thead className="text-xs text-gray-500"><tr><th className="py-2 text-right">التاريخ</th><th className="text-right">المشروع</th><th className="text-right">المهندس</th><th className="text-right">العمالة</th><th className="text-right">الحالة</th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="py-2"><Link className="text-navy hover:underline" href={`/report?id=${r.id}`}>{r.date}</Link></td>
                <td>{projects.data.find((p) => p.id === r.projectId)?.nameAr ?? r.projectId}</td>
                <td>{r.authorName}</td>
                <td className="tabular-nums">{totalManpower(r.manpower)}</td>
                <td><Badge tone={statusTone[r.status]}>{t(reportStatusLabel, r.status)}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}
