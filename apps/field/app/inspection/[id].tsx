import { Stack, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView } from "react-native";
import { inspectionResultLabel, inspectionStatusLabel, t, type Inspection, type InspectionResult } from "@sqc/shared";
import { call, errorText } from "@/firebase";
import { useDoc } from "@/hooks";
import { useSession } from "@/session";
import { Badge, Btn, Card, Chips, ErrorText, Input, Loading, T, s } from "@/ui";

export default function InspectionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const ir = useDoc<Inspection>(id ? `inspections/${id}` : null);
  const [result, setResult] = useState<InspectionResult>("approved");
  const [comments, setComments] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!session || ir.loading) return <Loading />;
  if (!ir.data) return <T>غير موجود.</T>;
  const i = ir.data;
  const open = i.status !== "inspected";

  async function record() {
    setBusy(true);
    setErr(null);
    try {
      await call("recordInspection", { inspectionId: i.id, result, comments: comments || undefined });
      router.back();
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Stack.Screen options={{ title: i.ref }} />
      <Card style={{ gap: 6 }}>
        <T bold size={16}>{i.activity}</T>
        <Badge tone={i.status} label={t(inspectionStatusLabel, i.status)} />
        <T muted>المنطقة: {i.area}</T>
        <T muted>مقدم الطلب: {i.requestedBy}</T>
        <T muted>الموعد: {i.scheduledFor.slice(0, 16).replace("T", " ")}</T>
        {i.result && <T>النتيجة: {t(inspectionResultLabel, i.result)}{i.comments ? ` · ${i.comments}` : ""}</T>}
      </Card>
      {open && (
        <Btn
          kind="secondary"
          label="تعبئة قائمة فحص لهذا الطلب"
          onPress={() => router.push({ pathname: "/checklist/new", params: { projectId: i.projectId, inspectionId: i.id, area: i.area } })}
        />
      )}
      {open && (
        <Card>
          <T bold style={{ marginBottom: 8 }}>نتيجة الفحص</T>
          <Chips<InspectionResult> value={result} onChange={setResult} options={(["approved", "approved_with_comments", "rejected"] as const).map((k) => ({ key: k, label: t(inspectionResultLabel, k) }))} />
          <Input label="الملاحظات" multiline value={comments} onChangeText={setComments} />
          <ErrorText text={err} />
          <Btn label="تسجيل النتيجة" onPress={record} disabled={busy} />
        </Card>
      )}
    </ScrollView>
  );
}
