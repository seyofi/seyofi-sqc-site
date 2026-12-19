"use client";
import Link from "next/link";
import { useState } from "react";
import {
  ncrActionLabel, ncrActionsFor, ncrOverdueDays, ncrStatusLabel, severityLabel, t,
  type Ncr, type NcrAction, type Photo as PhotoDoc,
} from "@sqc/shared";
import { Shell } from "@/components/Shell";
import { Badge, Button, Card, Empty, ErrorNote, Photo, inputClass, statusTone } from "@/components/ui";
import { call, errorText } from "@/lib/firebase";
import { useDoc, useParam } from "@/lib/hooks";
import { useSession } from "@/lib/session";

export default function NcrPage() {
  return (
    <Shell>
      <NcrView />
    </Shell>
  );
}

function NcrView() {
  const id = useParam("id");
  const { session } = useSession();
  const ncr = useDoc<Ncr>(id ? `ncrs/${id}` : null);
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (ncr.loading) return <Empty>جارٍ التحميل…</Empty>;
  if (!ncr.data) return <Empty>الملاحظة غير موجودة أو ليس لديك صلاحية.</Empty>;
  const n = ncr.data;
  const actions = ncrActionsFor(n.status, session!.role);
  const late = ncrOverdueDays(n.dueDate, n.status);

  async function run(action: NcrAction) {
    setBusy(true);
    setErr(null);
    try {
      await call("ncrAction", { ncrId: n.id, action, note: note || undefined });
      setNote("");
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Link href={`/project?id=${n.projectId}`} className="text-sm text-navy hover:underline">← العودة للمشروع</Link>
      <Card title={`${n.ref} · ${n.title}`} action={<div className="flex gap-2"><Badge tone={statusTone[n.severity]}>{t(severityLabel, n.severity)}</Badge><Badge tone={statusTone[n.status]}>{t(ncrStatusLabel, n.status)}</Badge>{late > 0 && <Badge tone="red">متأخرة {late} يوم</Badge>}</div>}>
        <dl className="grid gap-3 text-sm md:grid-cols-3">
          <div><dt className="text-xs text-gray-500">الموقع</dt><dd>{n.location}</dd></div>
          <div><dt className="text-xs text-gray-500">الجهة المسؤولة</dt><dd>{n.responsibleParty}</dd></div>
          <div><dt className="text-xs text-gray-500">المهلة</dt><dd>{n.dueDate}</dd></div>
          <div className="md:col-span-3"><dt className="text-xs text-gray-500">الوصف</dt><dd className="whitespace-pre-wrap leading-7">{n.description}</dd></div>
          <div><dt className="text-xs text-gray-500">رفعها</dt><dd>{n.raisedByName}</dd></div>
        </dl>
        {n.photoIds.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">{n.photoIds.map((pid) => <NcrPhoto key={pid} id={pid} />)}</div>
        )}
      </Card>
      {actions.length > 0 && (
        <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <input className={inputClass} placeholder="ملاحظة (مطلوبة عند رفض الإصلاح أو إعادة الفتح)" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            {actions.map((a) => <Button key={a} disabled={busy} variant={a === "reject_fix" || a === "reopen" ? "danger" : "primary"} onClick={() => run(a)}>{t(ncrActionLabel, a)}</Button>)}
          </div>
          <ErrorNote>{err}</ErrorNote>
        </div>
      )}
      <Card title="السجل">
        <ol className="space-y-2 text-sm">
          {[...n.history].sort((a, b) => a.at - b.at).map((h, i) => (
            <li key={i} className="flex flex-wrap gap-2">
              <span className="text-gray-500">{new Date(h.at).toLocaleString("ar-SA", { timeZone: "Asia/Riyadh" })}</span>
              <span>{h.from ? `${t(ncrStatusLabel, h.from)} ← ` : ""}{t(ncrStatusLabel, h.to)}</span>
              {h.note && <span className="text-gray-600">· {h.note}</span>}
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}

function NcrPhoto({ id }: { id: string }) {
  const ph = useDoc<PhotoDoc>(`photos/${id}`);
  return ph.data ? <Photo path={ph.data.storagePath} caption={ph.data.caption} /> : null;
}
