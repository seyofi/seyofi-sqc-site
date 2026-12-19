import { Stack, router, useLocalSearchParams } from "expo-router";
import { collection, doc, setDoc, updateDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import {
  WEATHER, dualDate, reportActionLabel, reportActionsFor, reportDraftSchema, reportStatusLabel, riyadhToday, t, totalManpower,
  weatherLabel, type DailyReport, type ManpowerLine, type Photo, type Project, type ReportAction, type Weather,
} from "@sqc/shared";
import { call, db, errorText } from "@/firebase";
import { useDoc } from "@/hooks";
import { captureSitePhoto } from "@/photos";
import { useSession } from "@/session";
import { Badge, Btn, C, Card, Chips, ErrorText, Input, Loading, PhotoThumb, Row, T, s } from "@/ui";

interface Form {
  weather: Weather;
  temperature: string;
  manpower: { trade: string; count: string }[];
  equipment: string;
  worksDone: string;
  issues: string;
  photoIds: string[];
}

const emptyForm: Form = {
  weather: "sunny",
  temperature: "",
  manpower: [{ trade: "", count: "" }],
  equipment: "",
  worksDone: "",
  issues: "",
  photoIds: [],
};

export default function ReportScreen() {
  const params = useLocalSearchParams<{ id: string; projectId?: string }>();
  const isNew = params.id === "new";
  const { session } = useSession();
  const existing = useDoc<DailyReport>(isNew ? null : `reports/${params.id}`);
  const projectId = isNew ? params.projectId : existing.data?.projectId;
  const project = useDoc<Project>(projectId ? `projects/${projectId}` : null);
  const [form, setForm] = useState<Form>(emptyForm);
  const [reportId, setReportId] = useState<string | null>(isNew ? null : params.id);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [loaded, setLoaded] = useState(isNew);

  useEffect(() => {
    const r = existing.data;
    if (!r || loaded) return;
    setForm({
      weather: r.weather,
      temperature: r.temperatureC != null ? String(r.temperatureC) : "",
      manpower: r.manpower.length ? r.manpower.map((m) => ({ trade: m.trade, count: String(m.count) })) : [{ trade: "", count: "" }],
      equipment: r.equipment.join("، "),
      worksDone: r.worksDone,
      issues: r.issues,
      photoIds: r.photoIds,
    });
    setLoaded(true);
  }, [existing.data, loaded]);

  if (!session || (!isNew && existing.loading) || !loaded) return <Loading />;
  const r = existing.data;
  const status = r?.status ?? "draft";
  const editable = isNew || (r != null && r.authorId === session.uid && (status === "draft" || status === "returned"));
  const date = r?.date ?? riyadhToday();

  function toInput() {
    const manpower: ManpowerLine[] = form.manpower
      .filter((m) => m.trade.trim())
      .map((m) => ({ trade: m.trade.trim(), count: Number(m.count) || 0 }));
    const temp = form.temperature.trim() ? Number(form.temperature) : undefined;
    return {
      projectId: projectId!,
      date,
      weather: form.weather,
      ...(temp != null && Number.isFinite(temp) ? { temperatureC: temp } : {}),
      manpower,
      equipment: form.equipment.split(/[،,\n]/).map((x) => x.trim()).filter(Boolean),
      worksDone: form.worksDone,
      issues: form.issues,
      photoIds: form.photoIds,
    };
  }

  /** Saves the draft straight to Firestore (allowed by the rules while it is a draft). */
  async function save(): Promise<string | null> {
    const parsed = reportDraftSchema.safeParse(toInput());
    if (!parsed.success) {
      setErr("أكمل الحقول: " + parsed.error.issues.map((i) => i.path.join(".")).join("، "));
      return null;
    }
    const now = Date.now();
    if (reportId) {
      await updateDoc(doc(db, "reports", reportId), { ...parsed.data, updatedAt: now });
      return reportId;
    }
    const ref = doc(collection(db, "reports"));
    await setDoc(ref, {
      id: ref.id,
      orgId: session!.orgId,
      authorId: session!.uid,
      authorName: session!.name,
      clientIds: project.data?.clientIds ?? [],
      status: "draft",
      version: 0,
      createdAt: now,
      updatedAt: now,
      ...parsed.data,
    });
    setReportId(ref.id);
    return ref.id;
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const saveDraft = () => run(async () => {
    if (await save()) Alert.alert("تم الحفظ", "حُفظت المسودة.");
  });

  const submit = () => run(async () => {
    const id = await save();
    if (!id) return;
    await call("reportAction", { reportId: id, action: "submit" });
    router.back();
  });

  const act = (action: ReportAction) => run(async () => {
    await call("reportAction", { reportId: reportId!, action, note: note || undefined });
    setNote("");
  });

  async function addPhoto(source: "camera" | "library") {
    if (!projectId) return;
    await run(async () => {
      const id = await captureSitePhoto({
        orgId: session!.orgId, projectId, uid: session!.uid, clientIds: project.data?.clientIds ?? [], caption: `تقرير ${date}`, source,
      });
      if (id) setForm((f) => ({ ...f, photoIds: [...f.photoIds, id] }));
    });
  }

  const managerActions = r ? reportActionsFor(r.status, session.role).filter((a) => a !== "submit") : [];

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: `تقرير ${date}` }} />
      <Card style={{ gap: 6 }}>
        <Row style={{ justifyContent: "space-between" }}>
          <T bold>{project.data?.nameAr ?? "…"}</T>
          <Badge tone={status} label={t(reportStatusLabel, status)} />
        </Row>
        <T muted size={13}>{dualDate(date)}</T>
        {r?.reviewNote && status === "returned" && <T style={{ color: C.red }}>ملاحظة المراجع: {r.reviewNote}</T>}
      </Card>

      {editable ? (
        <Card>
          <T bold style={{ marginBottom: 8 }}>الطقس</T>
          <Chips<Weather> value={form.weather} onChange={(w) => setForm({ ...form, weather: w })} options={WEATHER.map((w) => ({ key: w, label: t(weatherLabel, w) }))} />
          <Input label="درجة الحرارة (اختياري)" keyboardType="numeric" value={form.temperature} onChangeText={(v) => setForm({ ...form, temperature: v })} />

          <T bold style={{ marginBottom: 8 }}>العمالة (الإجمالي {totalManpower(form.manpower.map((m) => ({ count: Number(m.count) || 0 })))})</T>
          {form.manpower.map((m, i) => (
            <Row key={i} style={{ marginBottom: 8 }}>
              <View style={{ flex: 2 }}>
                <Input label="المهنة" value={m.trade} onChangeText={(v) => setForm({ ...form, manpower: form.manpower.map((x, j) => (j === i ? { ...x, trade: v } : x)) })} />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="العدد" keyboardType="number-pad" value={m.count} onChangeText={(v) => setForm({ ...form, manpower: form.manpower.map((x, j) => (j === i ? { ...x, count: v } : x)) })} />
              </View>
            </Row>
          ))}
          <Pressable onPress={() => setForm({ ...form, manpower: [...form.manpower, { trade: "", count: "" }] })}>
            <T style={{ color: C.navy, marginBottom: 12 }}>+ إضافة مهنة</T>
          </Pressable>

          <Input label="المعدات (افصل بفاصلة)" value={form.equipment} onChangeText={(v) => setForm({ ...form, equipment: v })} />
          <Input label="الأعمال المنفذة" multiline value={form.worksDone} onChangeText={(v) => setForm({ ...form, worksDone: v })} />
          <Input label="الملاحظات والمعوقات" multiline value={form.issues} onChangeText={(v) => setForm({ ...form, issues: v })} />

          <T bold style={{ marginBottom: 8 }}>الصور ({form.photoIds.length})</T>
          <PhotoStrip ids={form.photoIds} />
          <Row style={{ marginTop: 8 }}>
            <Btn style={{ flex: 1 }} kind="secondary" label="📷 الكاميرا" onPress={() => addPhoto("camera")} disabled={busy} />
            <Btn style={{ flex: 1 }} kind="secondary" label="من المعرض" onPress={() => addPhoto("library")} disabled={busy} />
          </Row>
        </Card>
      ) : (
        r && <ReadOnly r={r} />
      )}

      <ErrorText text={err} />

      {editable && (
        <Row>
          <Btn style={{ flex: 1 }} kind="secondary" label="حفظ مسودة" onPress={saveDraft} disabled={busy} />
          <Btn style={{ flex: 1 }} label="إرسال للاعتماد" onPress={submit} disabled={busy} />
        </Row>
      )}

      {managerActions.length > 0 && (
        <Card style={{ gap: 8, borderColor: "#fde68a", backgroundColor: C.amberSoft }}>
          {managerActions.some((a) => a === "return" || a === "reopen") && (
            <Input label="ملاحظة للمهندس (مطلوبة عند الإعادة)" value={note} onChangeText={setNote} />
          )}
          {managerActions.map((a) => (
            <Btn key={a} kind={a === "return" || a === "reopen" ? "danger" : "primary"} label={t(reportActionLabel, a)} onPress={() => act(a)} disabled={busy} />
          ))}
        </Card>
      )}
    </ScrollView>
  );
}

function ReadOnly({ r }: { r: DailyReport }) {
  return (
    <Card style={{ gap: 10 }}>
      <T>الطقس: {t(weatherLabel, r.weather)}{r.temperatureC != null ? ` · ${r.temperatureC}°` : ""}</T>
      <T bold>العمالة ({totalManpower(r.manpower)})</T>
      {r.manpower.map((m, i) => <T key={i} muted>{m.trade}: {m.count}</T>)}
      <T bold>المعدات</T>
      <T muted>{r.equipment.join("، ") || "لا يوجد"}</T>
      <T bold>الأعمال المنفذة</T>
      <T>{r.worksDone}</T>
      <T bold>الملاحظات</T>
      <T>{r.issues || "لا يوجد"}</T>
      <PhotoStrip ids={r.photoIds} />
      {r.version > 0 && <T muted size={12}>الإصدار {r.version}</T>}
    </Card>
  );
}

function PhotoStrip({ ids }: { ids: string[] }) {
  return (
    <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 }}>
      {ids.map((id) => <PhotoById key={id} id={id} />)}
    </View>
  );
}

function PhotoById({ id }: { id: string }) {
  const ph = useDoc<Photo>(`photos/${id}`);
  return ph.data ? <PhotoThumb path={ph.data.storagePath} /> : <View style={{ width: 96, height: 72, borderRadius: 8, backgroundColor: "#f1f5f9" }} />;
}
