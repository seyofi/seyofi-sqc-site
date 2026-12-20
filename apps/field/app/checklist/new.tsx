import { Stack, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import {
  CHECKLIST_ANSWERS, CHECKLIST_TEMPLATES, checklistAnswerLabel, checklistTemplate,
  type ChecklistAnswer, type Photo, type Project,
} from "@sqc/shared";
import { call, errorText } from "@/firebase";
import { useDoc } from "@/hooks";
import { captureSitePhoto } from "@/photos";
import { useSession } from "@/session";
import { Btn, C, Card, ErrorText, Input, Loading, PhotoThumb, T, s } from "@/ui";

const answerColor: Record<ChecklistAnswer, string> = { pass: C.green, fail: C.red, na: C.muted };

export default function NewChecklist() {
  const { projectId, inspectionId, area: initialArea, templateId: initialTemplate } = useLocalSearchParams<{
    projectId: string; inspectionId?: string; area?: string; templateId?: string;
  }>();
  const { session } = useSession();
  const project = useDoc<Project>(projectId ? `projects/${projectId}` : null);
  const [templateId, setTemplateId] = useState<string | null>(initialTemplate ?? null);
  const [area, setArea] = useState(initialArea ?? "");
  const [answers, setAnswers] = useState<Record<string, ChecklistAnswer>>({});
  const [note, setNote] = useState("");
  const [photoIds, setPhotoIds] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!session || project.loading) return <Loading />;
  const template = templateId ? checklistTemplate(templateId) : undefined;

  if (!template) {
    return (
      <ScrollView style={s.screen} contentContainerStyle={s.content}>
        <Stack.Screen options={{ title: "اختر قائمة الفحص" }} />
        <T muted>{project.data?.nameAr}</T>
        {CHECKLIST_TEMPLATES.map((tpl) => (
          <Pressable key={tpl.id} onPress={() => setTemplateId(tpl.id)}>
            <Card style={{ gap: 4 }}>
              <T bold>{tpl.ar}</T>
              <T muted size={13}>{tpl.items.length} بند</T>
            </Card>
          </Pressable>
        ))}
      </ScrollView>
    );
  }

  const answered = template.items.filter((i) => answers[i.id]).length;
  const fails = template.items.filter((i) => answers[i.id] === "fail").length;

  async function addPhoto() {
    setBusy(true);
    try {
      const id = await captureSitePhoto({
        orgId: session!.orgId, projectId: projectId!, uid: session!.uid, clientIds: project.data?.clientIds ?? [],
        caption: `${template!.ar} · ${area}`, source: "camera",
      });
      if (id) setPhotoIds((p) => [...p, id]);
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!area.trim()) return setErr("اكتب المنطقة أو العنصر الذي تم فحصه.");
    if (answered < template!.items.length) return setErr(`باقي ${template!.items.length - answered} بند بدون إجابة.`);
    if (fails > 0 && !note.trim()) return setErr("اكتب ملاحظة توضح البنود غير المطابقة.");
    setBusy(true);
    setErr(null);
    try {
      const r = await call<{ id: string }>("submitChecklist", { projectId, templateId: template!.id, area, inspectionId: inspectionId || undefined, answers, note, photoIds });
      router.replace({ pathname: "/checklist/[id]", params: { id: r.id } });
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: template.ar }} />
      <T muted>{project.data?.nameAr}</T>
      <Card>
        <Input label="المنطقة أو العنصر" placeholder="مثال: بلاطة الدور الثالث" value={area} onChangeText={setArea} />
        <T muted size={13}>تمت الإجابة على {answered} من {template.items.length}{fails > 0 ? ` · غير مطابق ${fails}` : ""}</T>
      </Card>
      {template.items.map((item, n) => (
        <Card key={item.id} style={{ gap: 8 }}>
          <T>{n + 1}. {item.ar}</T>
          <View style={{ flexDirection: "row-reverse", gap: 8 }}>
            {CHECKLIST_ANSWERS.map((a) => {
              const on = answers[item.id] === a;
              return (
                <Pressable
                  key={a}
                  onPress={() => setAnswers((prev) => ({ ...prev, [item.id]: a }))}
                  style={[s.chip, { flex: 1, alignItems: "center" }, on && { backgroundColor: answerColor[a], borderColor: answerColor[a] }]}
                >
                  <Text style={{ color: on ? "#fff" : C.text, fontSize: 13, fontWeight: on ? "700" : "400" }}>{checklistAnswerLabel[a].ar}</Text>
                </Pressable>
              );
            })}
          </View>
        </Card>
      ))}
      <Card>
        <Input label={fails > 0 ? "الملاحظات (مطلوبة)" : "الملاحظات"} multiline value={note} onChangeText={setNote} />
        <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
          {photoIds.map((id) => <Thumb key={id} id={id} />)}
        </View>
        <Btn kind="secondary" label="📷 إضافة صورة" onPress={addPhoto} disabled={busy} />
      </Card>
      <ErrorText text={err} />
      <Btn label="حفظ قائمة الفحص" onPress={submit} disabled={busy} />
    </ScrollView>
  );
}

function Thumb({ id }: { id: string }) {
  const ph = useDoc<Photo>(`photos/${id}`);
  return ph.data ? <PhotoThumb path={ph.data.storagePath} /> : null;
}
