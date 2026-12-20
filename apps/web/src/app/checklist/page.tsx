"use client";
import Link from "next/link";
import { checklistAnswerLabel, checklistResultLabel, dualDate, riyadhToday, type ChecklistRun, type Photo as PhotoDoc, type Project } from "@sqc/shared";
import { Shell } from "@/components/Shell";
import { Badge, Button, Empty, Photo } from "@/components/ui";
import { useDoc, useParam } from "@/lib/hooks";

export default function ChecklistPage() {
  return (
    <Shell>
      <ChecklistView />
    </Shell>
  );
}

function ChecklistView() {
  const id = useParam("id");
  const run = useDoc<ChecklistRun>(id ? `checklists/${id}` : null);
  const project = useDoc<Project>(run.data ? `projects/${run.data.projectId}` : null);
  if (run.loading) return <Empty>جارٍ التحميل…</Empty>;
  if (!run.data) return <Empty>القائمة غير موجودة أو ليس لديك صلاحية.</Empty>;
  const r = run.data;
  const p = project.data;
  const day = riyadhToday(new Date(r.createdAt));

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href={`/project?id=${r.projectId}`} className="text-sm text-navy hover:underline">← العودة للمشروع</Link>
        <Button variant="secondary" onClick={() => window.print()}>طباعة / حفظ PDF</Button>
      </div>
      <article className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-200 pb-4">
          <div>
            <div className="text-xs text-gray-500">SQC Consultants · قائمة فحص</div>
            <h1 className="text-xl font-bold text-navy">{r.ref} · {r.title}</h1>
            <div className="mt-1 text-sm text-gray-600">{p ? `${p.code} · ${p.nameAr}` : ""}</div>
          </div>
          <Badge tone={r.result === "pass" ? "green" : "red"}>{checklistResultLabel[r.result].ar}</Badge>
        </header>
        <dl className="mt-4 grid gap-3 text-sm md:grid-cols-3">
          <div><dt className="text-xs text-gray-500">المنطقة</dt><dd>{r.area}</dd></div>
          <div><dt className="text-xs text-gray-500">المهندس</dt><dd>{r.createdByName}</dd></div>
          <div><dt className="text-xs text-gray-500">التاريخ</dt><dd>{dualDate(day)}</dd></div>
        </dl>
        <table className="mt-5 w-full text-sm">
          <thead className="text-xs text-gray-500"><tr><th className="w-8 py-2 text-right">#</th><th className="text-right">البند</th><th className="w-28 text-right">النتيجة</th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {r.items.map((item, n) => {
              const a = r.answers[item.id];
              return (
                <tr key={item.id}>
                  <td className="py-2 tabular-nums text-gray-500">{n + 1}</td>
                  <td>{item.ar}</td>
                  <td><Badge tone={a === "pass" ? "green" : a === "fail" ? "red" : "neutral"}>{checklistAnswerLabel[a].ar}</Badge></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {r.note && <p className="mt-4 rounded-lg bg-gray-50 p-3 text-sm"><span className="font-medium">الملاحظات: </span>{r.note}</p>}
        {r.photoIds.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
            {r.photoIds.map((pid) => <PhotoById key={pid} id={pid} />)}
          </div>
        )}
      </article>
    </div>
  );
}

function PhotoById({ id }: { id: string }) {
  const ph = useDoc<PhotoDoc>(`photos/${id}`);
  return ph.data ? <Photo path={ph.data.storagePath} caption={ph.data.caption} /> : null;
}
