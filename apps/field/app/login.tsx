import { Redirect } from "expo-router";
import { signInWithEmailAndPassword } from "firebase/auth";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { auth, errorText } from "@/firebase";
import { useSession } from "@/session";
import { Btn, C, ErrorText, Input, T, s } from "@/ui";

const demo = (process.env.EXPO_PUBLIC_USE_EMULATORS ?? "true") === "true";

export default function Login() {
  const { session } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (session) return <Redirect href="/" />;

  async function login(as?: string) {
    setBusy(true);
    setErr(null);
    try {
      await signInWithEmailAndPassword(auth, (as ?? email).trim(), as ? "Demo@12345" : password);
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={s.screen}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 24 }}>
        <View style={{ alignItems: "center", marginBottom: 28 }}>
          <View style={{ backgroundColor: C.navy, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 8 }}>
            <Text style={{ color: "#fff", fontSize: 26, fontWeight: "800", letterSpacing: 2 }}>SQC</Text>
          </View>
          <T bold size={18} style={{ marginTop: 14, textAlign: "center" }}>الإشراف الميداني</T>
          <T muted size={13} style={{ textAlign: "center" }}>تطبيق مهندسي SQC Consultants</T>
        </View>
        <Input label="البريد الإلكتروني" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" style={{ textAlign: "left", writingDirection: "ltr" }} />
        <Input label="كلمة المرور" value={password} onChangeText={setPassword} secureTextEntry style={{ textAlign: "left", writingDirection: "ltr" }} />
        <ErrorText text={err} />
        <Btn label="دخول" onPress={() => login()} disabled={busy} />
        {demo && (
          <View style={{ marginTop: 24, gap: 8 }}>
            <T muted size={12}>نسخة تجريبية: ادخل بحساب تجريبي</T>
            <Btn kind="secondary" label="مهندس الإشراف" onPress={() => login("eng1@sqc.demo")} disabled={busy} />
            <Btn kind="secondary" label="مدير المشروع" onPress={() => login("pm@sqc.demo")} disabled={busy} />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
