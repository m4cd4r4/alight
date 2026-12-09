// Result cache for scripts/local-helper.mjs: a repeat lookup answers instantly
// instead of re-fetching a clip and re-running chord recognition (about 20s).
// Stores the title and chord list only, never audio. One small JSON file; a
// missing or corrupt file just means an empty cache.

import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

const MAX_ENTRIES = 500;

/** "  Let it  BE " and "let it be" are the same song. */
export function cacheKey(query) {
  return String(query).toLowerCase().replace(/\s+/g, " ").trim();
}

export async function loadCache(file) {
  try {
    const data = JSON.parse(await readFile(file, "utf8"));
    return data && typeof data === "object" && !Array.isArray(data) ? new Map(Object.entries(data)) : new Map();
  } catch {
    return new Map();
  }
}

export async function saveCache(file, map) {
  // Insertion order is age: drop the oldest past the cap.
  const entries = [...map.entries()].slice(-MAX_ENTRIES);
  await mkdir(dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  await writeFile(tmp, JSON.stringify(Object.fromEntries(entries)));
  await rename(tmp, file);
}

/** Only cache a real answer: a title and at least one chord. */
export function isCacheable(result) {
  return Boolean(result && typeof result.title === "string" && Array.isArray(result.chords) && result.chords.length);
}
