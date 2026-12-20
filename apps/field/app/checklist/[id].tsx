import { Stack, router, useLocalSearchParams } from "expo-router";
import { ScrollView, View } from "react-native";
import { checklistAnswerLabel, checklistResultLabel, type ChecklistRun, type Photo } from "@sqc/shared";
import { useDoc } from "@/hooks";
import { useSession } from "@/session";
import { Badge, Btn, Card, Loading, PhotoThumb, T, s } from "@/ui";

export default function ChecklistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const run = useDoc<ChecklistRun>(id ? `checklists/${id}` : null);
  if (!session || run.loading) return <Loading />;
  if (!run.data) return <T>غير موجود.</T>;
  const r = run.data;
  const failed = r.items.filter((i) => r.answers[i.id] === "fail");

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Stack.Screen options={{ title: r.ref }} />
      <Card style={{ gap: 6 }}>
        <T bold size={16}>{r.title}</T>
        <Badge tone={r.result === "pass" ? "closed" : "open"} label={checklistResultLabel[r.result].ar} />
        <T muted>المنطقة: {r.area}</T>
        <T muted>{r.createdByName} · {new Date(r.createdAt).toLocaleString("ar-SA", { timeZone: "Asia/Riyadh" })}</T>
        {!!r.note && <T>الملاحظات: {r.note}</T>}
      </Card>
      {r.items.map((item, n) => {
        const a = r.answers[item.id];
        return (
          <Card key={item.id} style={{ gap: 6 }}>
            <T>{n + 1}. {item.ar}</T>
            <Badge tone={a === "pass" ? "closed" : a === "fail" ? "open" : "draft"} label={checklistAnswerLabel[a].ar} />
          </Card>
        );
      })}
      {r.photoIds.length > 0 && (
        <Card>
          <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 }}>
            {r.photoIds.map((pid) => <Thumb key={pid} id={pid} />)}
          </View>
        </Card>
      )}
      {failed.length > 0 && session.role !== "client" && (
        <Btn
          kind="danger"
          label="+ ملاحظة عدم مطابقة من هذه القائمة"
          onPress={() =>
            router.push({
              pathname: "/ncr/new",
              params: { projectId: r.projectId, title: `${r.title}: ${failed[0].ar}`.slice(0, 140), location: r.area, description: failed.map((i) => `- ${i.ar}`).join("\n") + (r.note ? `\n${r.note}` : "") },
            })
          }
        />
      )}
    </ScrollView>
  );
}

function Thumb({ id }: { id: string }) {
  const ph = useDoc<Photo>(`photos/${id}`);
  return ph.data ? <PhotoThumb path={ph.data.storagePath} /> : null;
}
