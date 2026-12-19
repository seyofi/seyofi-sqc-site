"use client";
import { getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";
import { connectStorageEmulator, getStorage } from "firebase/storage";

const useEmulators = (process.env.NEXT_PUBLIC_USE_EMULATORS ?? "true") === "true";
const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "demo-sqc-site";
export const REGION = "me-central2";

const app =
  getApps()[0] ??
  initializeApp({
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "demo-key",
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? `${projectId}.appspot.com`,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  });

export const auth = getAuth(app);
export const db = getFirestore(app);
export const fns = getFunctions(app, REGION);
export const storage = getStorage(app);

declare global {
  // eslint-disable-next-line no-var
  var __sqcEmulators: boolean | undefined;
}
if (useEmulators && typeof window !== "undefined" && !globalThis.__sqcEmulators) {
  const host = window.location.hostname;
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
  connectFunctionsEmulator(fns, host, 5001);
  connectStorageEmulator(storage, host, 9199);
  globalThis.__sqcEmulators = true;
}

export function call<T = unknown>(name: string, data: unknown): Promise<T> {
  return httpsCallable(fns, name)(data).then((r) => r.data as T);
}

/** Turns a Firebase error into a short Arabic message. */
export function errorText(e: unknown): string {
  const code = (e as { code?: string }).code ?? "";
  const msg = (e as { message?: string }).message ?? "";
  if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")) return "البريد أو كلمة المرور غير صحيحة.";
  if (code.includes("permission-denied")) return "ليس لديك صلاحية لهذا الإجراء.";
  if (code.includes("failed-precondition")) return `لا يمكن تنفيذ الإجراء الآن: ${msg}`;
  if (code.includes("invalid-argument")) return `بيانات غير مكتملة: ${msg}`;
  if (code.includes("unavailable") || code.includes("network")) return "لا يوجد اتصال بالخادم. حاول مرة أخرى.";
  return msg || "حدث خطأ غير متوقع.";
}
