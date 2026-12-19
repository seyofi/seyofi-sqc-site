"use client";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { usePhotoUrl } from "@/lib/hooks";

type Tone = "neutral" | "blue" | "green" | "amber" | "red" | "navy";
const toneClass: Record<Tone, string> = {
  neutral: "bg-gray-100 text-gray-700",
  blue: "bg-blue-50 text-blue-700",
  green: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-800",
  red: "bg-red-50 text-red-700",
  navy: "bg-navy-soft text-navy",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${toneClass[tone]}`}>{children}</span>;
}

export const statusTone: Record<string, Tone> = {
  draft: "neutral", submitted: "amber", approved: "blue", published: "green", returned: "red",
  open: "red", awaiting_action: "amber", awaiting_verification: "blue", closed: "green",
  requested: "neutral", scheduled: "blue", inspected: "green", reinspection: "red",
  minor: "neutral", major: "amber", critical: "red",
};

export function Button({ variant = "primary", className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" }) {
  const v = {
    primary: "bg-navy text-white hover:bg-navy/90",
    secondary: "bg-white text-navy border border-gray-300 hover:bg-gray-50",
    danger: "bg-white text-red-700 border border-red-200 hover:bg-red-50",
  }[variant];
  return <button {...p} className={`rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-50 ${v} ${className}`} />;
}

export function Card({ title, action, children, className = "" }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-gray-200 bg-white p-5 shadow-sm ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-base font-semibold text-navy">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, tone = "navy" }: { label: string; value: ReactNode; tone?: Tone }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="text-xs text-gray-500">{label}</div>
      <div className={`mt-1 inline-block rounded-md px-1 text-2xl font-bold ${tone === "navy" ? "text-navy" : toneClass[tone]}`}>{value}</div>
    </div>
  );
}

export function Progress({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100">
        <div className="h-full rounded-full bg-sand" style={{ width: `${v}%` }} />
      </div>
      <span className="w-10 text-left text-xs tabular-nums text-gray-600">{v}%</span>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-sm text-gray-500">{children}</p>;
}

export function ErrorNote({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{children}</p>;
}

export function Photo({ path, caption, className = "" }: { path: string; caption?: string; className?: string }) {
  const url = usePhotoUrl(path);
  return (
    <figure className={className}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={caption ?? ""} className="aspect-[4/3] w-full rounded-lg object-cover" />
      ) : (
        <div className="aspect-[4/3] w-full animate-pulse rounded-lg bg-gray-100" />
      )}
      {caption && <figcaption className="mt-1 text-xs text-gray-600">{caption}</figcaption>}
    </figure>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-gray-700">{label}</span>
      {children}
    </label>
  );
}

export const inputClass = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-navy focus:outline-none";
