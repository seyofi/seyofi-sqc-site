/**
 * Ready-made inspection checklists, filled by the engineer on site.
 * The templates live in code for now; a later phase lets the admin edit them per organisation.
 * Wording is a starting point to be replaced by SQC's own forms after the discovery meeting.
 */

export type ChecklistAnswer = "pass" | "fail" | "na";
export const CHECKLIST_ANSWERS = ["pass", "fail", "na"] as const;

export interface ChecklistItem {
  id: string;
  ar: string;
  en: string;
}

export interface ChecklistTemplate {
  id: string;
  ar: string;
  en: string;
  items: ChecklistItem[];
}

export const CHECKLIST_TEMPLATES: ChecklistTemplate[] = [
  {
    id: "concrete-pour",
    ar: "قبل صب الخرسانة",
    en: "Before concrete pour",
    items: [
      { id: "formwork", ar: "الشدات مستقيمة ومثبتة ونظيفة ومدهونة بالزيت", en: "Formwork true, braced, clean and oiled" },
      { id: "levels", ar: "المناسيب والأبعاد مطابقة للمخططات", en: "Levels and dimensions match the drawings" },
      { id: "rebar-approved", ar: "استلام حديد التسليح معتمد", en: "Reinforcement inspection approved" },
      { id: "cover", ar: "البسكوت (الغطاء الخرساني) مركب بالسماكة المطلوبة", en: "Cover spacers fitted at the required thickness" },
      { id: "embeds", ar: "التمديدات والفتحات والقطع المدفونة في أماكنها", en: "Sleeves, openings and embeds in place" },
      { id: "mix", ar: "اعتماد الخلطة ومورد الخرسانة الجاهزة", en: "Mix design and ready-mix supplier approved" },
      { id: "cubes", ar: "تجهيز مكعبات الاختبار واختبار الهبوط", en: "Test cubes and slump test ready" },
      { id: "vibrators", ar: "الهزازات ومعدات الصب جاهزة ومعها احتياط", en: "Vibrators and pouring equipment ready with backup" },
      { id: "curing", ar: "خطة المعالجة جاهزة (ماء أو خيش أو مادة معالجة)", en: "Curing plan ready (water, hessian or compound)" },
      { id: "weather", ar: "الطقس مناسب، أو إجراءات الصب في الحر متخذة", en: "Weather suitable, or hot-weather measures in place" },
    ],
  },
  {
    id: "rebar",
    ar: "استلام حديد التسليح",
    en: "Reinforcement inspection",
    items: [
      { id: "diameters", ar: "الأقطار والأعداد مطابقة للمخططات", en: "Bar sizes and numbers match the drawings" },
      { id: "spacing", ar: "التباعد بين الأسياخ صحيح", en: "Bar spacing correct" },
      { id: "laps", ar: "أطوال الوصلات والتراكب صحيحة", en: "Lap and anchorage lengths correct" },
      { id: "stirrups", ar: "الكانات مقفلة وزاوية الخطاف صحيحة", en: "Stirrups closed with correct hooks" },
      { id: "chairs", ar: "الكراسي كافية تحت الحديد العلوي", en: "Enough chairs under the top steel" },
      { id: "clean", ar: "الحديد نظيف من الصدأ المتقشر والزيوت والطين", en: "Steel free of loose rust, oil and mud" },
      { id: "ties", ar: "الربط بالسلك محكم في التقاطعات", en: "Tie wire secure at intersections" },
      { id: "mill-cert", ar: "شهادة المصنع للحديد متوفرة", en: "Mill certificate available" },
    ],
  },
  {
    id: "waterproofing",
    ar: "استلام العزل المائي",
    en: "Waterproofing inspection",
    items: [
      { id: "surface", ar: "السطح نظيف وجاف ومستوٍ بدون بروزات", en: "Surface clean, dry and even" },
      { id: "primer", ar: "طبقة البرايمر مطبقة حسب تعليمات المصنع", en: "Primer applied to the maker's instructions" },
      { id: "material", ar: "المادة معتمدة ومطابقة للعينة", en: "Material approved and matches the sample" },
      { id: "overlaps", ar: "التراكبات لا تقل عن 10 سم ومحكمة", en: "Overlaps at least 10 cm and sealed" },
      { id: "upturns", ar: "الرفرف على الجدران بالارتفاع المطلوب", en: "Upturns on walls to the required height" },
      { id: "drains", ar: "معالجة حول الصفايات والفتحات", en: "Details around drains and penetrations" },
      { id: "flood-test", ar: "اختبار الغمر 48 ساعة بدون تسريب", en: "48-hour flood test with no leak" },
      { id: "protection", ar: "طبقة الحماية مركبة قبل الأعمال التالية", en: "Protection layer fitted before following works" },
    ],
  },
  {
    id: "blockwork",
    ar: "استلام أعمال البلوك",
    en: "Blockwork inspection",
    items: [
      { id: "type", ar: "نوع البلوك معتمد (عادي أو معزول)", en: "Block type approved (plain or insulated)" },
      { id: "plumb", ar: "الجدران رأسية ومستقيمة", en: "Walls plumb and straight" },
      { id: "joints", ar: "سماكة اللياسة بين الصفوف منتظمة ومملوءة", en: "Mortar joints even and filled" },
      { id: "bond", ar: "تداخل الصفوف صحيح وربط مع الأعمدة", en: "Bond pattern correct and tied to columns" },
      { id: "lintels", ar: "الأعتاب فوق الفتحات مركبة", en: "Lintels over openings in place" },
      { id: "openings", ar: "مقاسات فتحات الأبواب والشبابيك صحيحة", en: "Door and window openings to size" },
    ],
  },
  {
    id: "plumbing",
    ar: "استلام تمديدات السباكة",
    en: "Plumbing first-fix inspection",
    items: [
      { id: "routes", ar: "المسارات والأقطار مطابقة للمخططات", en: "Routes and pipe sizes match the drawings" },
      { id: "material", ar: "المواسير والقطع من النوع المعتمد", en: "Pipes and fittings of the approved type" },
      { id: "slopes", ar: "ميول الصرف صحيحة", en: "Drainage falls correct" },
      { id: "supports", ar: "التعليقات والتثبيت كافية", en: "Supports and fixings adequate" },
      { id: "pressure-test", ar: "اختبار الضغط ناجح ومسجل", en: "Pressure test passed and recorded" },
      { id: "sleeves", ar: "جلب العبور عبر الجدران والأسقف مركبة", en: "Sleeves through walls and slabs fitted" },
    ],
  },
];

export function checklistTemplate(id: string): ChecklistTemplate | undefined {
  return CHECKLIST_TEMPLATES.find((t) => t.id === id);
}

export const checklistAnswerLabel: Record<ChecklistAnswer, { ar: string; en: string }> = {
  pass: { ar: "مطابق", en: "Pass" },
  fail: { ar: "غير مطابق", en: "Fail" },
  na: { ar: "لا ينطبق", en: "N/A" },
};

export const checklistResultLabel: Record<"pass" | "fail", { ar: string; en: string }> = {
  pass: { ar: "مطابق", en: "Passed" },
  fail: { ar: "يوجد عدم مطابقة", en: "Failed" },
};

export class ChecklistError extends Error {}

/**
 * Checks the answers against the template and returns the overall result.
 * Every item needs an answer, any "fail" fails the checklist, and a failed checklist needs a note.
 */
export function evaluateChecklist(
  template: ChecklistTemplate,
  answers: Record<string, ChecklistAnswer>,
  note?: string,
): { result: "pass" | "fail"; failed: string[] } {
  const ids = new Set(template.items.map((i) => i.id));
  for (const key of Object.keys(answers)) {
    if (!ids.has(key)) throw new ChecklistError(`Unknown item ${key}`);
  }
  const missing = template.items.filter((i) => !answers[i.id]);
  if (missing.length > 0) throw new ChecklistError(`${missing.length} item(s) have no answer`);
  const failed = template.items.filter((i) => answers[i.id] === "fail").map((i) => i.id);
  if (failed.length > 0 && !note?.trim()) throw new ChecklistError("A note is required when an item fails");
  return { result: failed.length > 0 ? "fail" : "pass", failed };
}

export interface ChecklistRun {
  id: string;
  orgId: string;
  projectId: string;
  /** Running number per project, e.g. CL-004. */
  ref: string;
  templateId: string;
  /** Template title at the time of filling, so old runs still read right if a template changes. */
  title: string;
  area: string;
  inspectionId?: string;
  answers: Record<string, ChecklistAnswer>;
  /** Item wording at the time of filling, in order. */
  items: ChecklistItem[];
  note: string;
  result: "pass" | "fail";
  photoIds: string[];
  createdBy: string;
  createdByName: string;
  clientIds: string[];
  createdAt: number;
}
