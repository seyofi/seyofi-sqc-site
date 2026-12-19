"use client";
/**
 * Navigation helpers. The demo build swaps this file for an in-memory router
 * (see apps/web/demo), so pages must navigate through here, not window.location.
 */
export function navigate(href: string, replace = false) {
  if (replace) window.location.replace(href);
  else window.location.assign(href);
}

export function getParam(name: string): string | null {
  return new URLSearchParams(window.location.search).get(name);
}
