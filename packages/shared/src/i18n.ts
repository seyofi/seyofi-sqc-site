/** Arabic and English labels shared by the apps. Arabic is the default. */
import type {
  InspectionResult,
  InspectionStatus,
  NcrSeverity,
  NcrStatus,
  ProjectPhase,
  ReportStatus,
  Role,
  Weather,
} from "./model";
import type { NcrAction, ReportAction } from "./workflow";

export type Lang = "ar" | "en";
type Dict<K extends string> = Record<K, { ar: string; en: string }>;

export const roleLabel: Dict<Role> = {
  admin: { ar: "مدير النظام", en: "Administrator" },
  pm: { ar: "مدير المشروع", en: "Project manager" },
  engineer: { ar: "مهندس إشراف", en: "Site engineer" },
  client: { ar: "العميل", en: "Client" },
};

export const reportStatusLabel: Dict<ReportStatus> = {
  draft: { ar: "مسودة", en: "Draft" },
  submitted: { ar: "بانتظار الاعتماد", en: "Awaiting review" },
  approved: { ar: "معتمد", en: "Approved" },
  published: { ar: "منشور للعميل", en: "Published" },
  returned: { ar: "معاد بملاحظات", en: "Returned" },
};

export const reportActionLabel: Dict<ReportAction> = {
  submit: { ar: "إرسال للاعتماد", en: "Submit for review" },
  approve: { ar: "اعتماد", en: "Approve" },
  return: { ar: "إعادة بملاحظة", en: "Return with note" },
  publish: { ar: "نشر للعميل", en: "Publish to client" },
  reopen: { ar: "سحب للتصحيح", en: "Withdraw for correction" },
};

export const ncrStatusLabel: Dict<NcrStatus> = {
  open: { ar: "مفتوحة", en: "Open" },
  awaiting_action: { ar: "بانتظار إجراء المقاول", en: "Awaiting contractor" },
  awaiting_verification: { ar: "بانتظار التحقق", en: "Awaiting verification" },
  closed: { ar: "مغلقة", en: "Closed" },
};

export const ncrActionLabel: Dict<NcrAction> = {
  send_to_contractor: { ar: "إرسال للمقاول", en: "Send to contractor" },
  contractor_done: { ar: "المقاول نفّذ الإجراء", en: "Contractor fixed it" },
  verify_close: { ar: "تحقق وإغلاق", en: "Verify and close" },
  reject_fix: { ar: "رفض الإصلاح", en: "Reject the fix" },
  reopen: { ar: "إعادة فتح", en: "Reopen" },
};

export const severityLabel: Dict<NcrSeverity> = {
  minor: { ar: "بسيطة", en: "Minor" },
  major: { ar: "كبيرة", en: "Major" },
  critical: { ar: "حرجة", en: "Critical" },
};

export const inspectionStatusLabel: Dict<InspectionStatus> = {
  requested: { ar: "مطلوب", en: "Requested" },
  scheduled: { ar: "مجدول", en: "Scheduled" },
  inspected: { ar: "تم الفحص", en: "Inspected" },
  reinspection: { ar: "إعادة فحص", en: "Re-inspection" },
};

export const inspectionResultLabel: Dict<InspectionResult> = {
  approved: { ar: "مقبول", en: "Approved" },
  approved_with_comments: { ar: "مقبول بملاحظات", en: "Approved with comments" },
  rejected: { ar: "مرفوض", en: "Rejected" },
};

export const weatherLabel: Dict<Weather> = {
  sunny: { ar: "مشمس", en: "Sunny" },
  cloudy: { ar: "غائم", en: "Cloudy" },
  windy: { ar: "رياح", en: "Windy" },
  dusty: { ar: "غبار", en: "Dusty" },
  rainy: { ar: "ممطر", en: "Rainy" },
  hot: { ar: "حار جدًا", en: "Very hot" },
};

export const phaseLabel: Dict<ProjectPhase> = {
  design: { ar: "التصميم", en: "Design" },
  construction: { ar: "التنفيذ", en: "Construction" },
  handover: { ar: "التسليم", en: "Handover" },
  closed: { ar: "مغلق", en: "Closed" },
};

export function t<K extends string>(dict: Dict<K>, key: K, lang: Lang = "ar"): string {
  return dict[key]?.[lang] ?? key;
}

/** Gregorian date with the Hijri (Umm al-Qura) date beside it, as Saudi reports usually show. */
export function dualDate(iso: string, lang: Lang = "ar"): string {
  const d = new Date(`${iso}T12:00:00Z`);
  const locale = lang === "ar" ? "ar-SA" : "en-GB";
  const greg = new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
    year: "numeric",
    month: "long",
    day: "numeric",
    calendar: "gregory",
    timeZone: "Asia/Riyadh",
  }).format(d);
  const hijri = new Intl.DateTimeFormat(`${locale}-u-ca-islamic-umalqura`, {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Riyadh",
  }).format(d);
  return `${greg} · ${hijri}`;
}

/** Today's date in Riyadh as YYYY-MM-DD. */
export function riyadhToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(now);
}
