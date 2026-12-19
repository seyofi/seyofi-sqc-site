/** Demo accounts created by the seed script (emulator only). */
import type { Role } from "@sqc/shared";

export const ORG = "sqc";
export const PASSWORD = "Demo@12345";
export const USERS: { key: string; email: string; name: string; role: Role }[] = [
  { key: "admin", email: "admin@sqc.demo", name: "مدير النظام (تجريبي)", role: "admin" },
  { key: "pm", email: "pm@sqc.demo", name: "م. أحمد، مدير مشروع (تجريبي)", role: "pm" },
  { key: "eng1", email: "eng1@sqc.demo", name: "م. خالد، مهندس إشراف (تجريبي)", role: "engineer" },
  { key: "eng2", email: "eng2@sqc.demo", name: "م. ريم، مهندسة إشراف (تجريبي)", role: "engineer" },
  { key: "client", email: "client@sqc.demo", name: "ممثل المالك (تجريبي)", role: "client" },
];

