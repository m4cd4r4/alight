// The song library, loaded on demand. Home's first paint needs none of it, and
// it was about half of Home's script (Lighthouse mobile performance fell under
// the 0.95 CI gate). library.ts registers itself here as it loads, from
// whichever screen loads it first, so a lookup after that stays synchronous.

import { useEffect, useState } from "react";
import type { LibraryEntry } from "./pd-library.ts";

let library: readonly LibraryEntry[] | null = null;

/** Called by library.ts as it loads. */
export function registerLibrary(entries: readonly LibraryEntry[]): void {
  library = entries;
}

/** The library if any screen has loaded it yet, else null. */
export function libraryNow(): readonly LibraryEntry[] | null {
  return library;
}

export function loadLibrary(): Promise<readonly LibraryEntry[]> {
  return library ? Promise.resolve(library) : import("./library.ts").then((m) => m.LIBRARY);
}

/** The library, loading it when `needed`; null until it arrives. */
export function useLibrary(needed: boolean): readonly LibraryEntry[] | null {
  const [entries, setEntries] = useState(library);
  useEffect(() => {
    if (!needed || entries) return;
    let live = true;
    loadLibrary()
      .then((l) => {
        if (live) setEntries(l);
      })
      .catch(() => {}); // a failed load leaves the Continue pill or song waiting; nothing breaks
    return () => {
      live = false;
    };
  }, [needed, entries]);
  return entries;
}
