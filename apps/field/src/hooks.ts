import { doc, onSnapshot, type Query } from "firebase/firestore";
import { getDownloadURL, ref } from "firebase/storage";
import { useEffect, useState } from "react";
import { db, storage } from "./firebase";

export function useQuery<T>(q: Query | null, deps: unknown[]) {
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

export function useDoc<T>(path: string | null) {
  const [state, setState] = useState<{ data: T | null; loading: boolean }>({ data: null, loading: true });
  useEffect(() => {
    if (!path) return;
    return onSnapshot(doc(db, path), (s) => setState({ data: s.exists() ? ({ id: s.id, ...s.data() } as T) : null, loading: false }), () =>
      setState({ data: null, loading: false }),
    );
  }, [path]);
  return state;
}

export function usePhotoUrl(path?: string) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (path) getDownloadURL(ref(storage, path)).then(setUrl).catch(() => setUrl(null));
  }, [path]);
  return url;
}
