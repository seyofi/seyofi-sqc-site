import { checklistTemplate, formatRef, photoPath, riyadhToday } from "@sqc/shared";
import type { Data } from "./store";

export const ORG = "sqc";
export const PASSWORD = "Demo@12345";
export const DEMO_USERS = [
  { uid: "u-admin", email: "admin@sqc.demo", name: "مدير النظام (تجريبي)", role: "admin" },
  { uid: "u-pm", email: "pm@sqc.demo", name: "م. أحمد، مدير مشروع (تجريبي)", role: "pm" },
  { uid: "u-eng1", email: "eng1@sqc.demo", name: "م. خالد، مهندس إشراف (تجريبي)", role: "engineer" },
  { uid: "u-eng2", email: "eng2@sqc.demo", name: "م. ريم، مهندسة إشراف (تجريبي)", role: "engineer" },
  { uid: "u-client", email: "client@sqc.demo", name: "ممثل المالك (تجريبي)", role: "client" },
] as const;

/** Same demo data as scripts/src/seed.ts, with dates around today. */
export function seedData(): Data {
  const today = riyadhToday();
  const base = new Date(`${today}T12:00:00Z`).getTime();
  const day = (o: number) => new Date(base + o * 86_400_000).toISOString().slice(0, 10);
  /** 10 AM Riyadh on day(o), so the weekly report has dated records. */
  const at = (o: number, h = 10) => new Date(`${day(o)}T${String(h).padStart(2, "0")}:00:00+03:00`).getTime();
  const now = Date.now();
  const d: Data = { users: {}, orgs: {}, projects: {}, reports: {}, photos: {}, ncrs: {}, inspections: {}, checklists: {}, audit: {}, _auth: {} };

  for (const u of DEMO_USERS) {
    d.users![u.uid] = { uid: u.uid, orgId: ORG, email: u.email, displayName: u.name, role: u.role, lang: "ar", active: true };
    d._auth![u.email] = { uid: u.uid, password: PASSWORD, disabled: false };
  }
  d.orgs![ORG] = { id: ORG, name: "SQC Consultants", nameAr: "إس كيو سي للاستشارات الهندسية" };

  const tower = {
    id: "p-office-tower", orgId: ORG, code: "SQC-24-01", name: "Office Tower, Al Malqa (demo)", nameAr: "برج مكتبي، حي الملقا (تجريبي)",
    clientName: "مطوّر عقاري (تجريبي)", city: "الرياض", location: { lat: 24.8105, lng: 46.6216 }, phase: "construction", progress: 42,
    startDate: "2026-06-01", endDate: "2027-12-31", memberIds: ["u-pm", "u-eng1", "u-client"], clientIds: ["u-client"], createdAt: now, ncrSeq: 2, irSeq: 2, clSeq: 2,
  };
  const villas = {
    id: "p-villas", orgId: ORG, code: "SQC-24-02", name: "Residential Compound, North Riyadh (demo)", nameAr: "مجمع فلل سكنية، شمال الرياض (تجريبي)",
    clientName: "مالك خاص (تجريبي)", city: "الرياض", location: { lat: 24.8689, lng: 46.7095 }, phase: "construction", progress: 68,
    startDate: "2026-03-15", endDate: "2027-05-30", memberIds: ["u-pm", "u-eng2"], clientIds: [], createdAt: now, ncrSeq: 1, irSeq: 1, clSeq: 1,
  };
  d.projects![tower.id] = tower;
  d.projects![villas.id] = villas;

  const captions = ["تسليح البلاطة، المحور B", "فواصل الحديد", "الشدات قبل الصب", "أثناء الصب"];
  captions.forEach((caption, i) => {
    const id = `ph-${i + 1}`;
    d.photos![id] = {
      id, orgId: ORG, projectId: tower.id, storagePath: photoPath(ORG, tower.id, id), caption, takenAt: now, takenBy: "u-eng1",
      clientIds: ["u-client"], clientVisible: i < 3,
    };
  });

  const common = { orgId: ORG, projectId: tower.id, authorId: "u-eng1", authorName: DEMO_USERS[2].name, clientIds: ["u-client"], equipment: ["رافعة برجية", "مضخة خرسانة"], createdAt: now, updatedAt: now };
  const reports = [
    { id: "r-1", date: day(-3), status: "published", version: 1, weather: "sunny", temperatureC: 24, publishedAt: now, contentHash: "9f2c4d1a7b3e5f60a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718",
      manpower: [{ trade: "حدادون", count: 14 }, { trade: "نجارون", count: 10 }, { trade: "عمالة عامة", count: 8 }],
      worksDone: "تركيب حديد التسليح لبلاطة الدور الثالث، المحور A إلى D.", issues: "تأخر توريد حديد قطر 16 ملم يومًا واحدًا.", photoIds: ["ph-1", "ph-2"] },
    { id: "r-2", date: day(-2), status: "published", version: 1, weather: "dusty", temperatureC: 22, publishedAt: now, contentHash: "4b7e1c9d2a8f3e6b5c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b",
      manpower: [{ trade: "حدادون", count: 12 }, { trade: "نجارون", count: 12 }],
      worksDone: "فحص التسليح واستلامه، وتجهيز الشدات لصب البلاطة.", issues: "", photoIds: ["ph-3"] },
    { id: "r-3", date: day(-1), status: "submitted", version: 0, weather: "cloudy", temperatureC: 21,
      manpower: [{ trade: "خرسانة", count: 18 }], worksDone: "صب بلاطة الدور الثالث (حوالي 180 م³) وأخذ 6 مكعبات اختبار.", issues: "توقف المضخة 40 دقيقة.", photoIds: ["ph-4"] },
    { id: "r-4", date: day(0), status: "draft", version: 0, weather: "sunny", temperatureC: 23,
      manpower: [{ trade: "عمالة عامة", count: 6 }], worksDone: "معالجة الخرسانة بالرش، ونظافة الموقع.", issues: "", photoIds: [] },
  ];
  for (const r of reports) d.reports![r.id] = { ...common, ...r };
  d.reports!["r-5"] = {
    id: "r-5", orgId: ORG, projectId: villas.id, authorId: "u-eng2", authorName: DEMO_USERS[3].name, clientIds: [], date: day(-1), status: "returned", version: 0,
    weather: "hot", temperatureC: 27, manpower: [{ trade: "بنّاؤون", count: 9 }], equipment: [], worksDone: "بناء جدران الطابق الأرضي للفيلا 4.", issues: "",
    photoIds: [], reviewNote: "أضف صور الجدران وعدد العمالة لكل مهنة.", createdAt: now, updatedAt: now,
  };

  const ncrs = [
    { id: "n-1", p: tower, seq: 1, title: "غطاء خرساني أقل من المطلوب", severity: "major", status: "awaiting_action", description: "الغطاء الخرساني في الكمرة B3 حوالي 20 ملم بدل 40 ملم حسب المخططات.", location: "الدور الثالث، كمرة B3", due: day(2), made: -3 },
    { id: "n-2", p: tower, seq: 2, title: "تخزين الأسمنت على الأرض مباشرة", severity: "minor", status: "closed", description: "أكياس أسمنت مخزنة على الأرض بدون طبالي وبدون تغطية.", location: "منطقة التخزين", due: day(-5), made: -5, closed: -2 },
    { id: "n-3", p: villas, seq: 1, title: "شروخ في لياسة الفيلا 2", severity: "minor", status: "open", description: "شروخ شعرية في اللياسة الخارجية للواجهة الشمالية.", location: "فيلا 2، الواجهة الشمالية", due: day(-1), made: -4 },
  ];
  for (const n of ncrs) {
    d.ncrs![n.id] = {
      id: n.id, orgId: ORG, projectId: n.p.id, ref: formatRef("NCR", n.seq), title: n.title, description: n.description, severity: n.severity, location: n.location,
      raisedBy: "u-eng1", raisedByName: DEMO_USERS[2].name, responsibleParty: "المقاول الرئيسي", dueDate: n.due, status: n.status, photoIds: [],
      history: [{ at: at(n.made), by: "u-eng1", from: null, to: "open" }], clientIds: n.p.clientIds, createdAt: at(n.made), ...(n.closed !== undefined ? { closedAt: at(n.closed) } : {}),
    };
  }
  const irs = [
    { id: "i-1", p: tower, seq: 1, activity: "استلام تسليح بلاطة الدور الثالث", area: "الدور الثالث", status: "inspected", result: "approved_with_comments", comments: "زيادة الكراسي تحت الحديد العلوي." },
    { id: "i-2", p: tower, seq: 2, activity: "استلام عزل الخزان الأرضي", area: "الخزان الأرضي", status: "scheduled" },
    { id: "i-3", p: villas, seq: 1, activity: "استلام تمديدات السباكة", area: "فيلا 4", status: "scheduled" },
  ];
  for (const i of irs) {
    d.inspections![i.id] = {
      id: i.id, orgId: ORG, projectId: i.p.id, ref: formatRef("IR", i.seq), activity: i.activity, area: i.area, requestedBy: "المقاول الرئيسي",
      scheduledFor: `${day(1)}T09:00:00+03:00`, status: i.status, clientIds: i.p.clientIds, createdAt: now,
      ...(i.result ? { result: i.result, comments: i.comments, inspectedBy: "u-eng1", inspectedAt: at(-2) } : {}),
    };
  }
  const cls = [
    { id: "c-1", p: tower, seq: 1, templateId: "rebar", area: "بلاطة الدور الثالث", inspectionId: "i-1", fail: ["chairs"], made: at(-2), note: "الكراسي غير كافية تحت الحديد العلوي في الجهة الشمالية.", by: "u-eng1" },
    { id: "c-2", p: tower, seq: 2, templateId: "concrete-pour", area: "بلاطة الدور الثالث", fail: [] as string[], made: at(-2, 14), note: "", by: "u-eng1" },
    { id: "c-3", p: villas, seq: 1, templateId: "blockwork", area: "فيلا 2، الدور الأرضي", fail: [] as string[], made: at(-3), note: "", by: "u-eng2" },
  ];
  for (const c of cls) {
    const tpl = checklistTemplate(c.templateId)!;
    d.checklists![c.id] = {
      id: c.id, orgId: ORG, projectId: c.p.id, ref: formatRef("CL", c.seq), templateId: tpl.id, title: tpl.ar, area: c.area,
      ...(c.inspectionId ? { inspectionId: c.inspectionId } : {}),
      answers: Object.fromEntries(tpl.items.map((i) => [i.id, c.fail.includes(i.id) ? "fail" : "pass"])), items: tpl.items,
      note: c.note, result: c.fail.length ? "fail" : "pass", photoIds: [], createdBy: c.by,
      createdByName: DEMO_USERS.find((u) => u.uid === c.by)!.name, clientIds: c.p.clientIds, createdAt: c.made,
    };
  }
  return d;
}
