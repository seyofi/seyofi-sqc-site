/** In-memory router for the demo build (the page runs as one file with no server routes). */
import { useEffect, useState } from "react";

export interface Route { path: string; params: URLSearchParams }
let current: Route = { path: "/", params: new URLSearchParams() };
const listeners = new Set<(r: Route) => void>();

export function navigate(href: string, _replace = false) {
  const [path, qs] = href.split("?");
  current = { path: path || "/", params: new URLSearchParams(qs ?? "") };
  listeners.forEach((l) => l(current));
  window.scrollTo?.(0, 0);
}

export function getParam(name: string): string | null {
  return current.params.get(name);
}

export function useRoute(): Route {
  const [r, setR] = useState(current);
  useEffect(() => {
    listeners.add(setR);
    return () => {
      listeners.delete(setR);
    };
  }, []);
  return r;
}
