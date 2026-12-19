/**
 * In-browser stand-in for Firebase, used only by the demo build.
 * Data lives in memory and is saved to localStorage, so the demo works with no server.
 */
import { seedData } from "./seed";

type Doc = Record<string, unknown>;
export type Data = Record<string, Record<string, Doc>>;

const KEY = "sqc-demo-v1";
let data: Data = load();
const listeners = new Set<() => void>();

function load(): Data {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Data;
  } catch {
    // storage blocked: fall back to fresh data
  }
  return seedData();
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // quota or blocked: keep working in memory
  }
}

export function all(col: string): Record<string, Doc> {
  return (data[col] ??= {});
}

export function read(col: string, id: string): Doc | undefined {
  const d = data[col]?.[id];
  return d ? structuredClone(d) : undefined;
}

export function write(col: string, id: string, value: Doc, merge = false) {
  const c = (data[col] ??= {});
  c[id] = merge && c[id] ? { ...c[id], ...value } : value;
  for (const [k, v] of Object.entries(c[id]!)) if (v === undefined) delete c[id]![k];
  persist();
  queueMicrotask(() => listeners.forEach((l) => l()));
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function reset() {
  data = seedData();
  persist();
  listeners.forEach((l) => l());
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 12) + Date.now().toString(36).slice(-4);
}

export class FakeError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}
