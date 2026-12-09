// A tiny History-API router - no dependency, in keeping with the app's
// zero-runtime-dependency stance. `useRoutePath` re-renders on navigation;
// `navigate` pushes (or replaces) and notifies; `matchRoute` extracts `:params`.

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
}

function getPath(): string {
  return typeof window !== "undefined" ? window.location.pathname : "/";
}

/** The current path; components re-render when it changes. */
export function useRoutePath(): string {
  return useSyncExternalStore(subscribe, getPath, () => "/");
}

/** Push (or replace) a path. pushState does not emit popstate, so notify manually. */
export function navigate(to: string, opts?: { replace?: boolean }): void {
  if (getPath() === to && !opts?.replace) return;
  if (opts?.replace) window.history.replaceState(null, "", to);
  else window.history.pushState(null, "", to);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

/**
 * Match a path against a pattern like "/song/:slug". Returns the decoded params
 * (or `{}` for a static match), or null when it does not match.
 */
export function matchRoute(pattern: string, path: string): Record<string, string> | null {
  const pp = pattern.split("/").filter(Boolean);
  const ap = path.split("/").filter(Boolean);
  if (pp.length !== ap.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < pp.length; i++) {
    if (pp[i].startsWith(":")) params[pp[i].slice(1)] = decodeURIComponent(ap[i]);
    else if (pp[i] !== ap[i]) return null;
  }
  return params;
}
