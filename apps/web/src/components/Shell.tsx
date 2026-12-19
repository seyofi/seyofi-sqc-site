"use client";
import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { roleLabel, t } from "@sqc/shared";
import { navigate } from "@/lib/nav";
import { isManager, useSession } from "@/lib/session";

export function Shell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const { session, loading, logout } = useSession();
  useEffect(() => {
    if (!loading && !session) navigate("/login", true);
  }, [loading, session]);
  if (loading || !session) return <div className="p-10 text-center text-gray-500">جارٍ التحميل…</div>;
  const nav = [
    { href: "/", label: "الرئيسية" },
    ...(isManager(session.role) ? [{ href: "/review", label: "بانتظار الاعتماد" }] : []),
    ...(session.role === "admin" ? [{ href: "/admin", label: "الإدارة" }] : []),
  ];
  return (
    <div>
      <header className="no-print border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2">
              <span className="rounded-md bg-navy px-2 py-1 text-sm font-bold tracking-wide text-white">SQC</span>
              <span className="text-sm font-semibold text-navy">الإشراف والمتابعة</span>
            </Link>
            <nav className="hidden gap-4 text-sm text-gray-600 sm:flex">
              {nav.map((n) => (
                <Link key={n.href} href={n.href} className="hover:text-navy">{n.label}</Link>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-gray-600 md:inline">{session.name} · {t(roleLabel, session.role)}</span>
            <button onClick={() => logout()} className="text-gray-500 hover:text-red-700">خروج</button>
          </div>
        </div>
      </header>
      <main className={`mx-auto ${wide ? "max-w-6xl" : "max-w-5xl"} px-4 py-6`}>{children}</main>
    </div>
  );
}
