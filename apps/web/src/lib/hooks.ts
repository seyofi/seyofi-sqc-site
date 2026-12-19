"use client";
import { doc, onSnapshot, type DocumentReference, type Query } from "firebase/firestore";
import { getDownloadURL, ref } from "firebase/storage";
import { useEffect, useState } from "react";
import { db, storage } from "./firebase";

/** Live list from a Firestore query. Pass null to wait (e.g. until the session is known). */
export function useQuery<T>(q: Query | null, deps: unknown[]): { data: T[]; loading: boolean; error: string | null } {
  const [state, setState] = useState<{ data: T[]; loading: boolean; error: string | null }>({ data: [], loading: true, error: null });
  useEffect(() => {
    if (!q) return;
    return onSnapshot(
      q,
      (s) => setState({ data: s.docs.map((d) => ({ id: d.id, ...d.data() }) as T), loading: false, error: null }),
      (e) => setState({ data: [], loading: false, error: e.message }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

export function useDoc<T>(path: string | null): { data: T | null; loading: boolean; error: string | null } {
  const [state, setState] = useState<{ data: T | null; loading: boolean; error: string | null }>({ data: null, loading: true, error: null });
  useEffect(() => {
    if (!path) return;
    const r = doc(db, path) as DocumentReference;
    return onSnapshot(
      r,
      (s) => setState({ data: s.exists() ? ({ id: s.id, ...s.data() } as T) : null, loading: false, error: null }),
      (e) => setState({ data: null, loading: false, error: e.message }),
    );
  }, [path]);
  return state;
}

export function usePhotoUrl(storagePath: string | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!storagePath) return;
    getDownloadURL(ref(storage, storagePath)).then(setUrl).catch(() => setUrl(null));
  }, [storagePath]);
  return url;
}

export function useParam(name: string): string | null {
  const [v, setV] = useState<string | null>(null);
  useEffect(() => setV(new URLSearchParams(window.location.search).get(name)), [name]);
  return v;
}
