import { Link, Redirect, Stack } from "expo-router";
import { collection, query, where } from "firebase/firestore";
import { FlatList, Pressable, View } from "react-native";
import { phaseLabel, roleLabel, t, type Project } from "@sqc/shared";
import { db } from "@/firebase";
import { useQuery } from "@/hooks";
import { useSession } from "@/session";
import { Badge, Card, Empty, Loading, Progress, Row, T, s } from "@/ui";

export default function Projects() {
  const { session, loading, logout } = useSession();
  const q = session
    ? session.role === "engineer"
      ? query(collection(db, "projects"), where("orgId", "==", session.orgId), where("memberIds", "array-contains", session.uid))
      : query(collection(db, "projects"), where("orgId", "==", session.orgId))
    : null;
  const projects = useQuery<Project>(q, [session?.uid]);
  if (loading) return <Loading />;
  if (!session) return <Redirect href="/login" />;
  if (session.role === "client") {
    return (
      <View style={[s.screen, s.content]}>
        <T>هذا التطبيق لمهندسي الشركة. تقدر تتابع مشروعك من بوابة العملاء على الويب.</T>
        <Pressable onPress={logout}><T style={{ color: "#b91c1c", marginTop: 16 }}>خروج</T></Pressable>
      </View>
    );
  }
  return (
    <View style={s.screen}>
      <Stack.Screen options={{ headerLeft: () => <Pressable onPress={logout}><T style={{ color: "#fff" }} size={14}>خروج</T></Pressable> }} />
      <FlatList
        contentContainerStyle={s.content}
        data={projects.data}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={<T muted size={13}>{session.name} · {t(roleLabel, session.role)}</T>}
        ListEmptyComponent={projects.loading ? <Loading /> : <Empty text="لم يتم تعيينك على أي مشروع بعد." />}
        renderItem={({ item: p }) => (
          <Link href={{ pathname: "/project/[id]", params: { id: p.id } }} asChild>
            <Pressable>
              <Card style={{ gap: 8 }}>
                <Row style={{ justifyContent: "space-between" }}>
                  <T bold size={16} style={{ flex: 1 }}>{p.nameAr}</T>
                  <Badge tone="approved" label={t(phaseLabel, p.phase)} />
                </Row>
                <T muted size={13}>{p.code} · {p.clientName}</T>
                <Progress value={p.progress} />
              </Card>
            </Pressable>
          </Link>
        )}
      />
    </View>
  );
}
