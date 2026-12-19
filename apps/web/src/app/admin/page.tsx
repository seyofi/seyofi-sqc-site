"use client";
import { collection, doc, query, setDoc, updateDoc, where } from "firebase/firestore";
import { useState } from "react";
import { roleLabel, t, type Project, type Role, type UserProfile } from "@sqc/shared";
import { Shell } from "@/components/Shell";
import { Badge, Button, Card, Empty, ErrorNote, Field, inputClass } from "@/components/ui";
import { call, db, errorText } from "@/lib/firebase";
import { useQuery } from "@/lib/hooks";
import { useSession } from "@/lib/session";

export default function AdminPage() {
  return (
    <Shell wide>
      <Admin />
    </Shell>
  );
}

function Admin() {
  const { session } = useSession();
  const s = session!;
  const users = useQuery<UserProfile>(query(collection(db, "users"), where("orgId", "==", s.orgId)), [s.uid]);
  const projects = useQuery<Project>(query(collection(db, "projects"), where("orgId", "==", s.orgId)), [s.uid]);
  if (s.role !== "admin") return <Empty>هذه الصفحة لمدير النظام فقط.</Empty>;
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-navy">الإدارة</h1>
      <div className="grid gap-6 lg:grid-cols-2">
        <Invite />
        <NewProject orgId={s.orgId} />
      </div>
      <Card title="المستخدمون">
        {users.data.length === 0 ? <Empty>لا يوجد مستخدمون.</Empty> : (
          <table className="w-full text-sm">
            <thead className="text-xs text-gray-500"><tr><th className="py-2 text-right">الاسم</th><th className="text-right">البريد</th><th className="text-right">الدور</th><th className="text-right">الحالة</th><th /></tr></thead>
            <tbody className="divide-y divide-gray-100">
              {users.data.map((u) => (
                <tr key={u.uid}>
                  <td className="py-2">{u.displayName}</td>
                  <td dir="ltr" className="text-right">{u.email}</td>
                  <td>{t(roleLabel, u.role)}</td>
                  <td>{u.active ? <Badge tone="green">نشط</Badge> : <Badge tone="red">موقوف</Badge>}</td>
                  <td>{u.uid !== s.uid && <ToggleUser user={u} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <Card title="فريق كل مشروع">
        {projects.data.map((p) => <Members key={p.id} project={p} users={users.data} />)}
      </Card>
    </div>
  );
}

function ToggleUser({ user }: { user: UserProfile }) {
  const [err, setErr] = useState<string | null>(null);
  return (
    <span>
      <button
        className="text-xs text-gray-600 underline"
        onClick={() => call("setUserActive", { uid: user.uid, active: !user.active }).catch((e) => setErr(errorText(e)))}
      >
        {user.active ? "إيقاف" : "تفعيل"}
      </button>
      {err && <span className="ms-2 text-xs text-red-700">{err}</span>}
    </span>
  );
}

function Invite() {
  const [f, setF] = useState({ email: "", displayName: "", role: "engineer" as Role });
  const [result, setResult] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      const r = await call<{ tempPassword?: string; resetLink?: string }>("inviteUser", { ...f, lang: "ar" });
      setResult(r.tempPassword ? `تمت الإضافة. كلمة المرور المؤقتة (نسخة تجريبية فقط): ${r.tempPassword}` : "تمت الإضافة، وأُنشئ رابط تعيين كلمة المرور.");
      setF({ email: "", displayName: "", role: "engineer" });
    } catch (e2) {
      setErr(errorText(e2));
    }
  }
  return (
    <Card title="دعوة مستخدم">
      <form onSubmit={submit} className="space-y-3">
        <Field label="الاسم"><input className={inputClass} value={f.displayName} onChange={(e) => setF({ ...f, displayName: e.target.value })} required /></Field>
        <Field label="البريد"><input className={inputClass} dir="ltr" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></Field>
        <Field label="الدور">
          <select className={inputClass} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>
            {(["engineer", "pm", "client", "admin"] as const).map((r) => <option key={r} value={r}>{t(roleLabel, r)}</option>)}
          </select>
        </Field>
        <ErrorNote>{err}</ErrorNote>
        {result && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{result}</p>}
        <Button>دعوة</Button>
      </form>
    </Card>
  );
}

function NewProject({ orgId }: { orgId: string }) {
  const empty = { code: "", nameAr: "", name: "", clientName: "", city: "الرياض", startDate: "", endDate: "" };
  const [f, setF] = useState(empty);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      const ref = doc(collection(db, "projects"));
      await setDoc(ref, { id: ref.id, orgId, ...f, name: f.name || f.nameAr, phase: "construction", progress: 0, memberIds: [], clientIds: [], createdAt: Date.now() });
      setF(empty);
      setOk(true);
    } catch (e2) {
      setErr(errorText(e2));
    }
  }
  return (
    <Card title="مشروع جديد">
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
        <Field label="الرمز"><input className={inputClass} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} required /></Field>
        <Field label="المدينة"><input className={inputClass} value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} required /></Field>
        <div className="md:col-span-2"><Field label="اسم المشروع"><input className={inputClass} value={f.nameAr} onChange={(e) => setF({ ...f, nameAr: e.target.value })} required /></Field></div>
        <div className="md:col-span-2"><Field label="المالك"><input className={inputClass} value={f.clientName} onChange={(e) => setF({ ...f, clientName: e.target.value })} required /></Field></div>
        <Field label="البداية"><input type="date" className={inputClass} value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} required /></Field>
        <Field label="النهاية"><input type="date" className={inputClass} value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} required /></Field>
        <div className="md:col-span-2"><ErrorNote>{err}</ErrorNote>{ok && <p className="text-sm text-emerald-700">أُنشئ المشروع. أضف فريقه من الأسفل.</p>}</div>
        <div><Button>إنشاء</Button></div>
      </form>
    </Card>
  );
}

function Members({ project, users }: { project: Project; users: UserProfile[] }) {
  const [err, setErr] = useState<string | null>(null);
  async function toggle(u: UserProfile) {
    const has = project.memberIds.includes(u.uid);
    const memberIds = has ? project.memberIds.filter((x) => x !== u.uid) : [...project.memberIds, u.uid];
    const clientIds = u.role === "client" ? (has ? project.clientIds.filter((x) => x !== u.uid) : [...project.clientIds, u.uid]) : project.clientIds;
    try {
      await updateDoc(doc(db, "projects", project.id), { memberIds, clientIds });
    } catch (e) {
      setErr(errorText(e));
    }
  }
  return (
    <div className="border-b border-gray-100 py-3 last:border-0">
      <div className="mb-2 font-medium text-navy">{project.nameAr}</div>
      <div className="flex flex-wrap gap-2">
        {users.filter((u) => u.role !== "admin").map((u) => {
          const on = project.memberIds.includes(u.uid);
          return (
            <button key={u.uid} onClick={() => toggle(u)} className={`rounded-full border px-3 py-1 text-xs ${on ? "border-navy bg-navy text-white" : "border-gray-300 text-gray-600"}`}>
              {u.displayName}
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-xs text-gray-400">ملاحظة: إضافة عميل لاحقًا لا تُظهر له التقارير القديمة حتى يُعاد نشرها (يُعالج في المرحلة التالية).</p>
      {err && <p className="text-xs text-red-700">{err}</p>}
    </div>
  );
}
