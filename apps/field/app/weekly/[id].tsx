import { Link, Stack, useLocalSearchParams } from "expo-router";
import { collection, query, where } from "firebase/firestore";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import {
  checklistResultLabel, inspectionResultLabel, inspectionStatusLabel, ncrStatusLabel, riyadhDate, riyadhToday, severityLabel,
  shiftWeek, summarizeWeek, t, totalManpower, weatherLabel, weekOf,
  type ChecklistRun, type DailyReport, type Inspection, type Ncr, type Project,
} from "@sqc/shared";
import { db } from "@/firebase";
import { useDoc, useQuery } from "@/hooks";
import { useSession } from "@/session";
import { Badge, Btn, C, Card, Empty, Loading, Row, T, s } from "@/ui";

const dayName = (iso: string) => new Intl.DateTimeFormat("ar-SA", { weekday: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
const short = (v: string, n = 120) => (v.length > n ? `${v.slice(0, n)}…` : v);

/** The weekly client report on the phone: same numbers as the portal's /weekly page. */
export default function WeeklyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const [chosen, setChosen] = useState<string | null>(null);
  const project = useDoc<Project>(id ? `projects/${id}` : null);
  const scoped = (c: string, extra: ReturnType<typeof where>[] = []) =>
    session && id ? query(collection(db, c), where("orgId", "==", session.orgId), where("projectId", "==", id), ...extra) : null;
  // the weekly report is a client document, so it reads published reports only
  const reports = useQuery<DailyReport>(scoped("reports", [where("status", "==", "published")]), [id, session?.uid]);
  const ncrs = useQuery<Ncr>(scoped("ncrs"), [id, session?.uid]);
  const irs = useQuery<Inspection>(scoped("inspections"), [id, session?.uid]);
  const cls = useQuery<ChecklistRun>(scoped("checklists"), [id, session?.uid]);
  if (!session || project.loading) return <Loading />;
  if (!project.data) return <Empty text="المشروع غير موجود." />;
  const p = project.data;
  const today = riyadhToday();
  const latest = reports.data.reduce<string | null>((m, r) => (!m || r.date > m ? r.date : m), null);
  const week = weekOf(chosen ?? latest ?? today);
  const sum = summarizeWeek(week.start, { reports: reports.data, ncrs: ncrs.data, inspections: irs.data, checklists: cls.data });
  const nextStart = shiftWeek(week.start, 1);

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Stack.Screen options={{ title: "التقرير الأسبوعي" }} />
      <Card style={{ gap: 4 }}>
        <T bold size={16}>{p.nameAr}</T>
        <T muted size={13}>من {dayName(sum.start)} {sum.start} إلى {dayName(sum.end)} {sum.end}</T>
        <T muted size={12}>كما يراه العميل: التقارير المنشورة فقط.</T>
      </Card>
      <Row>
        <Btn style={{ flex: 1 }} kind="secondary" label="الأسبوع السابق" onPress={() => setChosen(shiftWeek(week.start, -1))} />
        <Btn style={{ flex: 1 }} kind="secondary" label="الأسبوع التالي" disabled={nextStart > today} onPress={() => setChosen(nextStart)} />
      </Row>

      <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 }}>
        <Kpi label="تقارير منشورة" value={sum.reports.length} note={sum.missingDays.length ? `${sum.missingDays.length} يوم بدون تقرير` : "كل أيام العمل"} warn={sum.missingDays.length > 0} />
        <Kpi label="عامل × يوم" value={sum.manDays} note={`أعلى يوم ${sum.peakManpower}`} />
        <Kpi label="ملاحظات مفتوحة" value={sum.ncrsOpen.length} note={`جديدة ${sum.ncrsRaised.length} · أُغلقت ${sum.ncrsClosed.length}${sum.ncrsOverdue.length ? ` · متأخرة ${sum.ncrsOverdue.length}` : ""}`} warn={sum.ncrsOverdue.length > 0} />
        <Kpi label="فحوصات وقوائم" value={sum.inspections.length + sum.checklists.length} note={`مرفوض ${sum.inspectionsRejected} · غير مطابق ${sum.checklistsFailed}`} warn={sum.inspectionsRejected + sum.checklistsFailed > 0} />
      </View>

      <T bold>الأعمال المنفذة</T>
      {sum.reports.length === 0 ? <Empty text="لا توجد تقارير منشورة لهذا الأسبوع." /> : sum.reports.map((r) => (
        <Link key={r.id} href={{ pathname: "/report/[id]", params: { id: r.id } }} asChild>
          <Pressable>
            <Card style={{ gap: 4 }}>
              <Row style={{ justifyContent: "space-between" }}>
                <T bold>{dayName(r.date)} {r.date}</T>
                <T muted size={13}>{t(weatherLabel, r.weather)} · العمالة {totalManpower(r.manpower)}</T>
              </Row>
              <T size={14}>{short(r.worksDone)}</T>
              {!!r.issues && <T size={13} style={{ color: C.amber }}>ملاحظة: {short(r.issues, 90)}</T>}
            </Card>
          </Pressable>
        </Link>
      ))}
      {sum.missingDays.length > 0 && <T muted size={12}>بدون تقرير منشور: {sum.missingDays.map(dayName).join("، ")}</T>}

      <T bold>الملاحظات المفتوحة</T>
      {sum.ncrsOpen.length === 0 ? <Empty text="لا توجد ملاحظات مفتوحة." /> : sum.ncrsOpen.map((n) => (
        <Link key={n.id} href={{ pathname: "/ncr/[id]", params: { id: n.id } }} asChild>
          <Pressable>
            <Card style={{ gap: 6 }}>
              <T bold>{n.ref} · {n.title}</T>
              <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 6 }}>
                <Badge tone={n.severity} label={t(severityLabel, n.severity)} />
                <Badge tone={n.status} label={t(ncrStatusLabel, n.status)} />
                {sum.ncrsOverdue.includes(n) && <Badge tone="critical" label={`متأخرة · المهلة ${n.dueDate}`} />}
              </View>
            </Card>
          </Pressable>
        </Link>
      ))}

      <T bold>الفحوصات وقوائم الفحص</T>
      {sum.inspections.length + sum.checklists.length === 0 ? <Empty text="لا توجد فحوصات هذا الأسبوع." /> : (
        <>
          {sum.inspections.map((i) => (
            <Card key={i.id} style={{ gap: 4 }}>
              <Row style={{ justifyContent: "space-between" }}>
                <T bold style={{ flex: 1 }}>{i.ref} · {i.activity}</T>
                <Badge tone={i.result === "rejected" ? "critical" : i.result ? "closed" : i.status} label={i.result ? t(inspectionResultLabel, i.result) : t(inspectionStatusLabel, i.status)} />
              </Row>
              <T muted size={13}>{i.area} · {i.inspectedAt ? riyadhDate(i.inspectedAt) : i.scheduledFor.slice(0, 10)}</T>
            </Card>
          ))}
          {sum.checklists.map((c) => (
            <Link key={c.id} href={{ pathname: "/checklist/[id]", params: { id: c.id } }} asChild>
              <Pressable>
                <Card style={{ gap: 4 }}>
                  <Row style={{ justifyContent: "space-between" }}>
                    <T bold style={{ flex: 1 }}>{c.ref} · {c.title}</T>
                    <Badge tone={c.result === "pass" ? "closed" : "open"} label={t(checklistResultLabel, c.result)} />
                  </Row>
                  <T muted size={13}>{c.area} · {riyadhDate(c.createdAt)}</T>
                </Card>
              </Pressable>
            </Link>
          ))}
        </>
      )}
      <T muted size={12}>النسخة القابلة للطباعة PDF في بوابة الويب.</T>
    </ScrollView>
  );
}

function Kpi({ label, value, note, warn }: { label: string; value: number; note: string; warn?: boolean }) {
  return (
    <Card style={{ width: "48%", gap: 2, padding: 12 }}>
      <T muted size={12}>{label}</T>
      <T bold size={22} style={{ color: C.navy }}>{value}</T>
      <T size={11} style={{ color: warn ? C.red : C.muted }}>{note}</T>
    </Card>
  );
}
