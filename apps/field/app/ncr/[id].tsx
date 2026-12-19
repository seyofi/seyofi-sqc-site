import { Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { ncrActionLabel, ncrActionsFor, ncrOverdueDays, ncrStatusLabel, severityLabel, t, type Ncr, type NcrAction, type Photo } from "@sqc/shared";
import { call, errorText } from "@/firebase";
import { useDoc } from "@/hooks";
import { useSession } from "@/session";
import { Badge, Btn, C, Card, ErrorText, Input, Loading, PhotoThumb, T, s } from "@/ui";

export default function NcrScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const ncr = useDoc<Ncr>(id ? `ncrs/${id}` : null);
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!session || ncr.loading) return <Loading />;
  if (!ncr.data) return <T>غير موجودة.</T>;
  const n = ncr.data;
  const actions = ncrActionsFor(n.status, session.role);
  const late = ncrOverdueDays(n.dueDate, n.status);

  async function act(action: NcrAction) {
    setBusy(true);
    setErr(null);
    try {
      await call("ncrAction", { ncrId: n.id, action, note: note || undefined });
      setNote("");
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Stack.Screen options={{ title: n.ref }} />
      <Card style={{ gap: 8 }}>
        <T bold size={16}>{n.title}</T>
        <View style={{ flexDirection: "row-reverse", gap: 6, flexWrap: "wrap" }}>
          <Badge tone={n.severity} label={t(severityLabel, n.severity)} />
          <Badge tone={n.status} label={t(ncrStatusLabel, n.status)} />
          {late > 0 && <Badge tone="critical" label={`متأخرة ${late} يوم`} />}
        </View>
        <T muted>الموقع: {n.location}</T>
        <T muted>المسؤول: {n.responsibleParty} · المهلة {n.dueDate}</T>
        <T>{n.description}</T>
        <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 }}>
          {n.photoIds.map((pid) => <Thumb key={pid} id={pid} />)}
        </View>
      </Card>
      {actions.length > 0 && (
        <Card style={{ gap: 8, backgroundColor: C.amberSoft, borderColor: "#fde68a" }}>
          <Input label="ملاحظة (مطلوبة عند رفض الإصلاح أو إعادة الفتح)" value={note} onChangeText={setNote} />
          {actions.map((a) => (
            <Btn key={a} kind={a === "reject_fix" || a === "reopen" ? "danger" : "primary"} label={t(ncrActionLabel, a)} onPress={() => act(a)} disabled={busy} />
          ))}
        </Card>
      )}
      <ErrorText text={err} />
      <Card style={{ gap: 4 }}>
        <T bold>السجل</T>
        {[...n.history].sort((a, b) => a.at - b.at).map((h, i) => (
          <T key={i} muted size={13}>
            {new Date(h.at).toLocaleDateString("en-CA")} · {h.from ? `${t(ncrStatusLabel, h.from)} ← ` : ""}{t(ncrStatusLabel, h.to)}{h.note ? ` · ${h.note}` : ""}
          </T>
        ))}
      </Card>
    </ScrollView>
  );
}

function Thumb({ id }: { id: string }) {
  const ph = useDoc<Photo>(`photos/${id}`);
  return ph.data ? <PhotoThumb path={ph.data.storagePath} size={140} /> : null;
}
