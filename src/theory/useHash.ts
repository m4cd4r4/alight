// The URL hash (the section slug on a Theory page), as state. navigate() uses
// replaceState and dispatches popstate, which does not fire hashchange, so both
// are listened for.

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
  };
}

function getHash(): string {
  const raw = typeof window !== "undefined" ? window.location.hash.replace(/^#/, "") : "";
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function useHash(): string {
  return useSyncExternalStore(subscribe, getHash, () => "");
}
