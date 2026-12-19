import { all, read, FakeError } from "./store";

type Listener = (u: FakeUser | null) => void;
export interface FakeUser {
  uid: string;
  email: string;
  displayName: string;
  getIdTokenResult(): Promise<{ claims: Record<string, unknown> }>;
}
export type User = FakeUser;

const SESSION_KEY = "sqc-demo-session";
const listeners = new Set<Listener>();

function makeUser(uid: string): FakeUser | null {
  const p = read("users", uid) as { email: string; displayName: string; orgId: string; role: string; active: boolean } | undefined;
  if (!p || !p.active) return null;
  return {
    uid,
    email: p.email,
    displayName: p.displayName,
    getIdTokenResult: async () => ({ claims: { orgId: p.orgId, role: p.role } }),
  };
}

function stored(): string | null {
  try {
    return sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export const auth = {
  get currentUser(): FakeUser | null {
    const uid = stored() ?? (auth as { _uid?: string })._uid ?? null;
    return uid ? makeUser(uid) : null;
  },
} as { currentUser: FakeUser | null; _uid?: string };

function setUid(uid: string | null) {
  auth._uid = uid ?? undefined;
  try {
    if (uid) sessionStorage.setItem(SESSION_KEY, uid);
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
  const u = uid ? makeUser(uid) : null;
  listeners.forEach((l) => l(u));
}

export const getAuth = () => auth;
export const initializeAuth = () => auth;
export const connectAuthEmulator = () => {};

export function onAuthStateChanged(_a: unknown, cb: Listener) {
  listeners.add(cb);
  setTimeout(() => cb(auth.currentUser), 0);
  return () => listeners.delete(cb);
}

export async function signInWithEmailAndPassword(_a: unknown, email: string, password: string) {
  const rec = all("_auth")[email.trim().toLowerCase()] as { uid: string; password: string; disabled: boolean } | undefined;
  if (!rec || rec.password !== password) throw new FakeError("auth/invalid-credential", "Wrong email or password");
  if (rec.disabled) throw new FakeError("auth/user-disabled", "This account is disabled");
  setUid(rec.uid);
  return { user: makeUser(rec.uid)! };
}

export async function signOut() {
  setUid(null);
}
