import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider } from "@/session";
import { C } from "@/ui";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: C.navy },
            headerTintColor: "#fff",
            headerTitleStyle: { fontWeight: "700" },
            headerTitleAlign: "center",
            contentStyle: { backgroundColor: C.bg },
          }}
        >
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="index" options={{ title: "مشاريعي" }} />
          <Stack.Screen name="project/[id]" options={{ title: "المشروع" }} />
          <Stack.Screen name="report/[id]" options={{ title: "التقرير اليومي" }} />
          <Stack.Screen name="ncr/new" options={{ title: "ملاحظة عدم مطابقة" }} />
          <Stack.Screen name="ncr/[id]" options={{ title: "الملاحظة" }} />
          <Stack.Screen name="inspection/[id]" options={{ title: "طلب الفحص" }} />
          <Stack.Screen name="checklist/new" options={{ title: "قائمة فحص" }} />
          <Stack.Screen name="checklist/[id]" options={{ title: "قائمة الفحص" }} />
          <Stack.Screen name="weekly/[id]" options={{ title: "التقرير الأسبوعي" }} />
        </Stack>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
