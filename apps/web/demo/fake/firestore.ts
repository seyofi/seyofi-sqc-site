import { all, FakeError, newId, read, subscribe, write } from "./store";
import { auth } from "./auth";

type Filter = { field: string; op: "==" | "in" | "array-contains"; value: unknown };
export interface CollectionRef { kind: "query"; col: string; filters: Filter[] }
export type Query = CollectionRef;
export interface DocumentReference { kind: "doc"; col: string; id: string; path: string }

export const getFirestore = () => ({});
export const connectFirestoreEmulator = () => {};
export const setLogLevel = () => {};

export function collection(_db: unknown, col: string): CollectionRef {
  return { kind: "query", col, filters: [] };
}

export function doc(a: unknown, path?: string, id?: string): DocumentReference {
  if ((a as CollectionRef)?.kind === "query") {
    const c = a as CollectionRef;
    const docId = path ?? newId();
    return { kind: "doc", col: c.col, id: docId, path: `${c.col}/${docId}` };
  }
  const full = id ? `${path}/${id}` : path!;
  const [col, docId] = full.split("/") as [string, string];
  return { kind: "doc", col, id: docId, path: full };
}

export function where(field: string, op: Filter["op"], value: unknown): Filter {
  return { field, op, value };
}

export function query(q: CollectionRef, ...filters: Filter[]): CollectionRef {
  return { ...q, filters: [...q.filters, ...filters] };
}

// ---- the parts of the security rules that decide what each role may read ----
function me() {
  const u = auth.currentUser;
  if (!u) return null;
  const p = read("users", u.uid) as { orgId: string; role: string } | undefined;
  return p ? { uid: u.uid, ...p } : null;
}

function canRead(col: string, d: Record<string, unknown>): boolean {
  const m = me();
  if (!m) return false;
  if (col === "users") return d.uid === m.uid || (m.role !== "client" && d.orgId === m.orgId);
  if (m.role !== "client") {
    if (d.orgId !== m.orgId) return false;
    return col !== "audit" || m.role === "admin" || m.role === "pm";
  }
  const clients = (d.clientIds as string[] | undefined) ?? [];
  if (!clients.includes(m.uid)) return false;
  if (col === "reports") return d.status === "published";
  if (col === "photos") return d.clientVisible === true;
  return ["projects", "ncrs", "inspections", "checklists"].includes(col);
}

function canWrite(col: string): boolean {
  const m = me();
  if (!m || m.role === "client") return false;
  if (col === "projects") return m.role === "admin" || m.role === "pm";
  return col === "reports" || col === "photos";
}

function matches(d: Record<string, unknown>, f: Filter): boolean {
  const v = d[f.field];
  if (f.op === "==") return v === f.value;
  if (f.op === "in") return (f.value as unknown[]).includes(v);
  return Array.isArray(v) && v.includes(f.value);
}

function snapDoc(col: string, id: string) {
  const d = read(col, id);
  return { id, exists: () => d != null, data: () => d, get: (k: string) => d?.[k], ref: doc({}, `${col}/${id}`) };
}

function runQuery(q: CollectionRef) {
  const docs = Object.entries(all(q.col))
    .filter(([, d]) => q.filters.every((f) => matches(d, f)) && canRead(q.col, d))
    .map(([id]) => snapDoc(q.col, id));
  return { docs, size: docs.length, empty: docs.length === 0 };
}

export function onSnapshot(target: CollectionRef | DocumentReference, next: (s: never) => void, error?: (e: Error) => void) {
  const emit = () => {
    try {
      if (target.kind === "doc") {
        const d = read(target.col, target.id);
        if (d && !canRead(target.col, d)) throw new FakeError("permission-denied", "Missing or insufficient permissions.");
        next(snapDoc(target.col, target.id) as never);
      } else next(runQuery(target) as never);
    } catch (e) {
      error?.(e as Error);
    }
  };
  setTimeout(emit, 0);
  return subscribe(emit);
}

export async function getDoc(r: DocumentReference) {
  const d = read(r.col, r.id);
  if (d && !canRead(r.col, d)) throw new FakeError("permission-denied", "Missing or insufficient permissions.");
  return snapDoc(r.col, r.id);
}

export async function getDocs(q: CollectionRef) {
  return runQuery(q);
}

export async function setDoc(r: DocumentReference, value: Record<string, unknown>) {
  if (!canWrite(r.col)) throw new FakeError("permission-denied", "Missing or insufficient permissions.");
  write(r.col, r.id, structuredClone(value));
}

export async function updateDoc(r: DocumentReference, value: Record<string, unknown>) {
  if (!canWrite(r.col)) throw new FakeError("permission-denied", "Missing or insufficient permissions.");
  const cur = read(r.col, r.id);
  if (!cur) throw new FakeError("not-found", "No document to update");
  if (r.col === "reports" && !["draft", "returned"].includes(cur.status as string)) throw new FakeError("permission-denied", "Report is locked");
  write(r.col, r.id, structuredClone(value), true);
}

export async function addDoc(c: CollectionRef, value: Record<string, unknown>) {
  const r = doc(c);
  await setDoc(r, value);
  return r;
}
