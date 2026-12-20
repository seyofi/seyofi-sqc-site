import { Link, Stack, router, useLocalSearchParams } from "expo-router";
import { collection, query, where } from "firebase/firestore";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import {
  checklistResultLabel, inspectionStatusLabel, ncrOverdueDays, ncrStatusLabel, reportStatusLabel, riyadhToday, severityLabel, t, totalManpower,
  type ChecklistRun, type DailyReport, type Inspection, type Ncr, type Project,
} from "@sqc/shared";
import { db } from "@/firebase";
import { useDoc, useQuery } from "@/hooks";
import { useSession } from "@/session";
import { Badge, Btn, Card, Chips, Empty, Loading, Progress, Row, T, s } from "@/ui";

type Tab = "reports" | "ncrs" | "irs" | "cls";

export default function ProjectScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const [tab, setTab] = useState<Tab>("reports");
  const project = useDoc<Project>(id ? `projects/${id}` : null);
  const scoped = (c: string) => (session && id ? query(collection(db, c), where("orgId", "==", session.orgId), where("projectId", "==", id)) : null);
  const reports = useQuery<DailyReport>(scoped("reports"), [id, session?.uid]);
  const ncrs = useQuery<Ncr>(scoped("ncrs"), [id, session?.uid]);
  const irs = useQuery<Inspection>(scoped("inspections"), [id, session?.uid]);
  const cls = useQuery<ChecklistRun>(scoped("checklists"), [id, session?.uid]);
  if (project.loading || !session) return <Loading />;
  if (!project.data) return <Empty text="المشروع غير موجود." />;
  const p = project.data;
  const today = riyadhToday();
  const mineToday = reports.data.find((r) => r.date === today && r.authorId === session.uid);

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Stack.Screen options={{ title: p.code }} />
      <Card style={{ gap: 6 }}>
        <T bold size={17}>{p.nameAr}</T>
        <T muted size={13}>{p.clientName} · {p.city}</T>
        <Progress value={p.progress} />
      </Card>

      <Row>
        <Btn
          style={{ flex: 1 }}
          label={mineToday ? "فتح تقرير اليوم" : "+ تقرير اليوم"}
          onPress={() => router.push({ pathname: "/report/[id]", params: mineToday ? { id: mineToday.id } : { id: "new", projectId: p.id } })}
        />
        <Btn style={{ flex: 1 }} kind="secondary" label="+ ملاحظة" onPress={() => router.push({ pathname: "/ncr/new", params: { projectId: p.id } })} />
      </Row>
      <Row>
        <Btn style={{ flex: 1 }} kind="secondary" label="+ قائمة فحص" onPress={() => router.push({ pathname: "/checklist/new", params: { projectId: p.id } })} />
        <Btn style={{ flex: 1 }} kind="secondary" label="التقرير الأسبوعي" onPress={() => router.push({ pathname: "/weekly/[id]", params: { id: p.id } })} />
      </Row>

      <Chips<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { key: "reports", label: `التقارير (${reports.data.length})` },
          { key: "ncrs", label: `الملاحظات (${ncrs.data.filter((n) => n.status !== "closed").length})` },
          { key: "irs", label: `الفحوصات (${irs.data.length})` },
          { key: "cls", label: `القوائم (${cls.data.length})` },
        ]}
      />

      {tab === "reports" &&
        (reports.data.length === 0 ? <Empty text="لا توجد تقارير." /> :
          [...reports.data].sort((a, b) => b.date.localeCompare(a.date)).map((r) => (
            <Link key={r.id} href={{ pathname: "/report/[id]", params: { id: r.id } }} asChild>
              <Pressable>
                <Card style={{ gap: 4 }}>
                  <Row style={{ justifyContent: "space-between" }}>
                    <T bold>{r.date}</T>
                    <Badge tone={r.status} label={t(reportStatusLabel, r.status)} />
                  </Row>
                  <T muted size={13}>{r.authorName} · العمالة {totalManpower(r.manpower)}</T>
                </Card>
              </Pressable>
            </Link>
          )))}

      {tab === "ncrs" &&
        (ncrs.data.length === 0 ? <Empty text="لا توجد ملاحظات." /> :
          [...ncrs.data].sort((a, b) => b.createdAt - a.createdAt).map((n) => {
            const late = ncrOverdueDays(n.dueDate, n.status);
            return (
              <Link key={n.id} href={{ pathname: "/ncr/[id]", params: { id: n.id } }} asChild>
                <Pressable>
                  <Card style={{ gap: 6 }}>
                    <T bold>{n.ref} · {n.title}</T>
                    <T muted size={13}>{n.location} · المهلة {n.dueDate}</T>
                    <View style={{ flexDirection: "row-reverse", gap: 6, flexWrap: "wrap" }}>
                      <Badge tone={n.severity} label={t(severityLabel, n.severity)} />
                      <Badge tone={n.status} label={t(ncrStatusLabel, n.status)} />
                      {late > 0 && <Badge tone="critical" label={`متأخرة ${late} يوم`} />}
                    </View>
                  </Card>
                </Pressable>
              </Link>
            );
          }))}

      {tab === "irs" &&
        (irs.data.length === 0 ? <Empty text="لا توجد طلبات فحص." /> :
          [...irs.data].sort((a, b) => b.createdAt - a.createdAt).map((i) => (
            <Link key={i.id} href={{ pathname: "/inspection/[id]", params: { id: i.id } }} asChild>
              <Pressable>
                <Card style={{ gap: 4 }}>
                  <Row style={{ justifyContent: "space-between" }}>
                    <T bold style={{ flex: 1 }}>{i.ref} · {i.activity}</T>
                    <Badge tone={i.status} label={t(inspectionStatusLabel, i.status)} />
                  </Row>
                  <T muted size={13}>{i.area} · {i.scheduledFor.slice(0, 16).replace("T", " ")}</T>
                </Card>
              </Pressable>
            </Link>
          )))}
      {tab === "cls" &&
        (cls.data.length === 0 ? <Empty text="لا توجد قوائم فحص." /> :
          [...cls.data].sort((a, b) => b.createdAt - a.createdAt).map((c) => (
            <Link key={c.id} href={{ pathname: "/checklist/[id]", params: { id: c.id } }} asChild>
              <Pressable>
                <Card style={{ gap: 4 }}>
                  <Row style={{ justifyContent: "space-between" }}>
                    <T bold style={{ flex: 1 }}>{c.ref} · {c.title}</T>
                    <Badge tone={c.result === "pass" ? "closed" : "open"} label={t(checklistResultLabel, c.result)} />
                  </Row>
                  <T muted size={13}>{c.area} · {c.createdByName}</T>
                </Card>
              </Pressable>
            </Link>
          )))}
    </ScrollView>
  );
}
