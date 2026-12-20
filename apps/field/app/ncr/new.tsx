import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { createNcrSchema, riyadhToday, severityLabel, t, type NcrSeverity, type Photo, type Project } from "@sqc/shared";
import { call, errorText } from "@/firebase";
import { useDoc } from "@/hooks";
import { captureSitePhoto } from "@/photos";
import { useSession } from "@/session";
import { Btn, Card, Chips, ErrorText, Input, Loading, PhotoThumb, Row, T, s } from "@/ui";

export default function NewNcr() {
  const { projectId, title, location, description } = useLocalSearchParams<{ projectId: string; title?: string; location?: string; description?: string }>();
  const { session } = useSession();
  const project = useDoc<Project>(projectId ? `projects/${projectId}` : null);
  const [f, setF] = useState({ title: title ?? "", description: description ?? "", severity: "minor" as NcrSeverity, location: location ?? "", responsibleParty: "المقاول الرئيسي", dueDate: riyadhToday() });
  const [photoIds, setPhotoIds] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!session || project.loading) return <Loading />;

  async function addPhoto() {
    setBusy(true);
    try {
      const id = await captureSitePhoto({ orgId: session!.orgId, projectId: projectId!, uid: session!.uid, clientIds: project.data?.clientIds ?? [], caption: f.title || "ملاحظة", source: "camera" });
      if (id) setPhotoIds((p) => [...p, id]);
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const parsed = createNcrSchema.safeParse({ projectId, ...f, photoIds });
    if (!parsed.success) return setErr("أكمل الحقول: " + parsed.error.issues.map((i) => i.path.join(".")).join("، "));
    setBusy(true);
    setErr(null);
    try {
      await call("createNcr", parsed.data);
      router.back();
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <T muted>{project.data?.nameAr}</T>
      <Card>
        <Input label="العنوان" value={f.title} onChangeText={(v) => setF({ ...f, title: v })} />
        <Input label="الموقع في المشروع" value={f.location} onChangeText={(v) => setF({ ...f, location: v })} />
        <T bold style={{ marginBottom: 8 }}>الخطورة</T>
        <Chips<NcrSeverity> value={f.severity} onChange={(v) => setF({ ...f, severity: v })} options={(["minor", "major", "critical"] as const).map((k) => ({ key: k, label: t(severityLabel, k) }))} />
        <Input label="الوصف" multiline value={f.description} onChangeText={(v) => setF({ ...f, description: v })} />
        <Input label="الجهة المسؤولة" value={f.responsibleParty} onChangeText={(v) => setF({ ...f, responsibleParty: v })} />
        <Input label="المهلة (YYYY-MM-DD)" value={f.dueDate} onChangeText={(v) => setF({ ...f, dueDate: v })} style={{ textAlign: "left" }} />
        <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
          {photoIds.map((id) => <Thumb key={id} id={id} />)}
        </View>
        <Btn kind="secondary" label="📷 إضافة صورة" onPress={addPhoto} disabled={busy} />
      </Card>
      <ErrorText text={err} />
      <Row><Btn style={{ flex: 1 }} label="حفظ الملاحظة" onPress={save} disabled={busy} /></Row>
    </ScrollView>
  );
}

function Thumb({ id }: { id: string }) {
  const ph = useDoc<Photo>(`photos/${id}`);
  return ph.data ? <PhotoThumb path={ph.data.storagePath} /> : null;
}
