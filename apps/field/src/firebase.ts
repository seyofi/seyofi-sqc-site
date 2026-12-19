import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, getReactNativePersistence, initializeAuth, type Auth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";
import { connectStorageEmulator, getStorage } from "firebase/storage";

const useEmulators = (process.env.EXPO_PUBLIC_USE_EMULATORS ?? "true") === "true";
const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? "demo-sqc-site";
const REGION = "me-central2";

const firstApp = getApps().length === 0;
const app =
  getApps()[0] ??
  initializeApp({
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? "demo-key",
    projectId,
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
    storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? `${projectId}.appspot.com`,
  });

export const auth: Auth = firstApp ? initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) }) : getAuth(app);
export const db = getFirestore(app);
export const fns = getFunctions(app, REGION);
export const storage = getStorage(app);

if (useEmulators && firstApp) {
  // The emulators run on the computer that serves the app with `expo start`.
  const host = process.env.EXPO_PUBLIC_EMULATOR_HOST ?? Constants.expoConfig?.hostUri?.split(":")[0] ?? "127.0.0.1";
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
  connectFunctionsEmulator(fns, host, 5001);
  connectStorageEmulator(storage, host, 9199);
}

export function call<T = unknown>(name: string, data: unknown): Promise<T> {
  return httpsCallable(fns, name)(data).then((r) => r.data as T);
}

export function errorText(e: unknown): string {
  const code = (e as { code?: string }).code ?? "";
  const msg = (e as { message?: string }).message ?? "";
  if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")) return "البريد أو كلمة المرور غير صحيحة.";
  if (code.includes("permission-denied")) return "ليس لديك صلاحية لهذا الإجراء.";
  if (code.includes("unavailable") || code.includes("network")) return "لا يوجد اتصال. سيُحفظ عملك ويُرسل عند عودة الشبكة إن أمكن.";
  if (code.includes("invalid-argument") || code.includes("failed-precondition")) return msg;
  return msg || "حدث خطأ غير متوقع.";
}
