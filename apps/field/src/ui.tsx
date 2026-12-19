import type { ReactNode } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from "react-native";
import { usePhotoUrl } from "./hooks";

export const C = {
  navy: "#0f2a44",
  navySoft: "#e8eef5",
  sand: "#b8925a",
  bg: "#f6f7f9",
  border: "#e5e7eb",
  text: "#1d2733",
  muted: "#6b7280",
  red: "#b91c1c",
  redSoft: "#fef2f2",
  green: "#047857",
  greenSoft: "#ecfdf5",
  amber: "#92400e",
  amberSoft: "#fffbeb",
};

const toneColors: Record<string, [string, string]> = {
  draft: [C.muted, "#f3f4f6"], submitted: [C.amber, C.amberSoft], approved: ["#1d4ed8", "#eff6ff"], published: [C.green, C.greenSoft],
  returned: [C.red, C.redSoft], open: [C.red, C.redSoft], awaiting_action: [C.amber, C.amberSoft], awaiting_verification: ["#1d4ed8", "#eff6ff"],
  closed: [C.green, C.greenSoft], scheduled: ["#1d4ed8", "#eff6ff"], inspected: [C.green, C.greenSoft], reinspection: [C.red, C.redSoft],
  requested: [C.muted, "#f3f4f6"], minor: [C.muted, "#f3f4f6"], major: [C.amber, C.amberSoft], critical: [C.red, C.redSoft],
};

/** Right-to-left text. Every label in the app goes through this. */
export function T({ children, style, muted, bold, size = 15 }: { children: ReactNode; style?: object; muted?: boolean; bold?: boolean; size?: number }) {
  return (
    <Text style={[{ writingDirection: "rtl", textAlign: "right", color: muted ? C.muted : C.text, fontSize: size, fontWeight: bold ? "700" : "400" }, style]}>
      {children}
    </Text>
  );
}

export function Badge({ tone, label }: { tone: string; label: string }) {
  const [fg, bg] = toneColors[tone] ?? [C.muted, "#f3f4f6"];
  return (
    <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, alignSelf: "flex-start" }}>
      <Text style={{ color: fg, fontSize: 12, fontWeight: "600" }}>{label}</Text>
    </View>
  );
}

export function Btn({ label, onPress, kind = "primary", disabled, style }: { label: string; onPress: () => void; kind?: "primary" | "secondary" | "danger"; disabled?: boolean; style?: ViewStyle }) {
  const bg = kind === "primary" ? C.navy : "#fff";
  const fg = kind === "primary" ? "#fff" : kind === "danger" ? C.red : C.navy;
  const border = kind === "danger" ? "#fecaca" : kind === "secondary" ? "#d1d5db" : C.navy;
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [s.btn, { backgroundColor: bg, borderColor: border, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, style]}>
      <Text style={{ color: fg, fontWeight: "600", fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: "row-reverse", alignItems: "center", gap: 8 }, style]}>{children}</View>;
}

export function Input(props: TextInputProps & { label: string }) {
  const { label, style, ...rest } = props;
  return (
    <View style={{ marginBottom: 12 }}>
      <T size={13} bold style={{ marginBottom: 4 }}>{label}</T>
      <TextInput placeholderTextColor="#9ca3af" {...rest} style={[s.input, rest.multiline ? { minHeight: 90, textAlignVertical: "top" } : null, style]} />
    </View>
  );
}

export function Chips<K extends string>({ options, value, onChange }: { options: { key: K; label: string }[]; value: K; onChange: (k: K) => void }) {
  return (
    <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
      {options.map((o) => (
        <Pressable key={o.key} onPress={() => onChange(o.key)} style={[s.chip, value === o.key && { backgroundColor: C.navy, borderColor: C.navy }]}>
          <Text style={{ color: value === o.key ? "#fff" : C.text, fontSize: 13 }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Progress({ value }: { value: number }) {
  return (
    <Row>
      <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: "#f1f5f9", overflow: "hidden", flexDirection: "row-reverse" }}>
        <View style={{ width: `${Math.max(0, Math.min(100, value))}%`, backgroundColor: C.sand }} />
      </View>
      <T size={12} muted>{value}%</T>
    </Row>
  );
}

export function Loading() {
  return <ActivityIndicator style={{ marginTop: 40 }} color={C.navy} />;
}

export function Empty({ text }: { text: string }) {
  return <T muted style={{ textAlign: "center", marginVertical: 24 }}>{text}</T>;
}

export function ErrorText({ text }: { text: string | null }) {
  if (!text) return null;
  return <Text style={{ color: C.red, backgroundColor: C.redSoft, padding: 10, borderRadius: 8, textAlign: "right", marginBottom: 10 }}>{text}</Text>;
}

export function PhotoThumb({ path, size = 96 }: { path: string; size?: number }) {
  const url = usePhotoUrl(path);
  return url ? (
    <Image source={{ uri: url }} style={{ width: size, height: size * 0.75, borderRadius: 8 }} />
  ) : (
    <View style={{ width: size, height: size * 0.75, borderRadius: 8, backgroundColor: "#f1f5f9" }} />
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { backgroundColor: "#fff", borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 14 },
  btn: { borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, alignItems: "center", borderWidth: 1 },
  input: { backgroundColor: "#fff", borderWidth: 1, borderColor: "#d1d5db", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, textAlign: "right", writingDirection: "rtl" },
  chip: { borderWidth: 1, borderColor: "#d1d5db", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: "#fff" },
});
