"use client";
import { signInWithEmailAndPassword } from "firebase/auth";
import { useEffect, useState } from "react";
import { auth, errorText } from "@/lib/firebase";
import { navigate } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { Button, ErrorNote, Field, inputClass } from "@/components/ui";

const DEMO = [
  ["admin@sqc.demo", "مدير النظام"],
  ["pm@sqc.demo", "مدير المشروع"],
  ["eng1@sqc.demo", "مهندس الإشراف"],
  ["client@sqc.demo", "العميل"],
] as const;
const demoMode = (process.env.NEXT_PUBLIC_USE_EMULATORS ?? "true") === "true";

export default function LoginPage() {
  const { session } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (session) navigate("/", true);
  }, [session]);

  async function login(e?: React.FormEvent, as?: string) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signInWithEmailAndPassword(auth, as ?? email, as ? "Demo@12345" : password);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
        <div className="mb-6 text-center">
          <span className="rounded-md bg-navy px-3 py-1.5 text-lg font-bold tracking-wide text-white">SQC</span>
          <h1 className="mt-4 text-lg font-semibold text-navy">الإشراف والمتابعة</h1>
          <p className="mt-1 text-sm text-gray-500">بوابة المشاريع لشركة SQC Consultants</p>
        </div>
        <form onSubmit={login} className="space-y-4">
          <Field label="البريد الإلكتروني">
            <input className={inputClass} type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field label="كلمة المرور">
            <input className={inputClass} type="password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          <ErrorNote>{error}</ErrorNote>
          <Button className="w-full" disabled={busy}>دخول</Button>
        </form>
        {demoMode && (
          <div className="mt-6 border-t border-gray-100 pt-4">
            <p className="mb-2 text-xs text-gray-500">نسخة تجريبية: ادخل بأحد الأدوار</p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO.map(([em, label]) => (
                <Button key={em} variant="secondary" disabled={busy} onClick={() => login(undefined, em)} type="button">{label}</Button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
