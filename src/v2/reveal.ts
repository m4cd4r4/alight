// The Intro to the app: which Play features a device has been shown so far.
// A fresh device opens Play pared back (the keys, the 4-bar staff and Play) and
// each finished song reveals the next feature in REVEAL_ORDER, until the full UI
// is there. A device that already has song history starts with everything shown,
// decided once on the first load after this shipped. "Show everything" shows it
// all at once without losing the place in the intro.
//
// Pure functions do the work so node:test can cover them; the storage wrappers at
// the bottom swallow every storage error (private mode, quota) and fall back to
// showing everything, so a device that cannot remember never gets stuck pared back.

import { parse as parseRecent, STORAGE_KEY as RECENT_KEY, type KV } from "./recent.ts";

/**
 * Play's features in reveal order, simplest first (docs/intro/PROJECT-PLAN.md,
 * row 1 has the full table). The base that is always shown is not listed: the
 * keys, the 4-bar staff, Play/Pause, the song title, More (with the intro switch)
 * and the end-of-song card.
 */
export const REVEAL_ORDER = [
  "chord-name", // the big chord name, Next chord, capo note
  "stepper", // previous / next buttons, the position count, Start / Restart, the hint line
  "speed", // More: Speed; the end card's Slower
  "pads", // the chord pad row under the keys
  "lyrics", // the lyric lines under the staff
  "broken", // More: Broken chords
  "all-chords", // More: All chords (and its Lyrics switch)
  "beat", // More: Count-in, Metronome, Tempo, Loop
  "sound-input", // More: Sound, instrument, volume, MIDI, mic
  "more", // More: voicing, key, keyboard layout, fingering, melody only, share; the end card's harder voicing
] as const;

export type Feature = (typeof REVEAL_ORDER)[number];

/** Features whose controls live inside the More panel: the reveal glows the More button first. */
export const PANEL_FEATURES: ReadonlySet<Feature> = new Set<Feature>([
  "speed",
  "broken",
  "all-chords",
  "beat",
  "sound-input",
  "more",
]);

export interface RevealState {
  /** How many of REVEAL_ORDER are revealed (0 = the base only). */
  level: number;
  /** "Show everything" is on: every feature shows, whatever the level. */
  showAll: boolean;
}

export const TOTAL = REVEAL_ORDER.length;
export const FRESH: RevealState = { level: 0, showAll: false };
export const FULL: RevealState = { level: TOTAL, showAll: false };

const clampLevel = (n: number) => Math.max(0, Math.min(TOTAL, Math.floor(n)));

/** True once every feature has been revealed by finishing songs (or the device started full). */
export function isComplete(s: RevealState): boolean {
  return s.level >= TOTAL;
}

export function isShown(s: RevealState, f: Feature): boolean {
  return s.showAll || REVEAL_ORDER.indexOf(f) < s.level;
}

/** A finished song reveals exactly one more feature, unless everything already shows. */
export function finishSong(s: RevealState): { state: RevealState; revealed: Feature | null } {
  if (s.showAll || isComplete(s)) return { state: s, revealed: null };
  return { state: { ...s, level: s.level + 1 }, revealed: REVEAL_ORDER[s.level] };
}

export function setShowAll(s: RevealState, on: boolean): RevealState {
  return { ...s, showAll: on };
}

/** "Start the intro again": back to the base, with "Show everything" off. */
export function restartIntro(): RevealState {
  return { ...FRESH };
}

/** Whether alight:recent shows the device has played or looked up a song before. */
export function hasHistory(recentRaw: string | null): boolean {
  const r = parseRecent(recentRaw);
  return !!r.last || r.songs.length > 0;
}

/**
 * Read a stored reveal state. Null when nothing is stored yet (the first load
 * decides). Anything unreadable shows everything: a device that may have had
 * the features is never sent back to the base by a bad write.
 */
export function parseReveal(raw: string | null): RevealState | null {
  if (raw === null) return null;
  try {
    const d = JSON.parse(raw) as Record<string, unknown> | null;
    if (!d || typeof d !== "object" || typeof d.level !== "number" || !Number.isFinite(d.level)) return FULL;
    return { level: clampLevel(d.level), showAll: d.showAll === true };
  } catch {
    return FULL;
  }
}

/** The once-only decision for a device with nothing stored: history means everything shows. */
export function decide(recentRaw: string | null): RevealState {
  return hasHistory(recentRaw) ? { ...FULL } : { ...FRESH };
}

export function serialize(s: RevealState): string {
  return JSON.stringify({ v: 1, level: s.level, showAll: s.showAll });
}

// ---- "Finished a song" ---------------------------------------------------------

/**
 * What the finish detector remembers between renders. A song counts as finished
 * when the playhead steps forward onto the last step (by Play, a key, or a step
 * button) or playback reaches the end. Once it has counted, it waits until the
 * playhead is back at the start, so a back-and-forth on the last step or the
 * end card that follows playback never counts twice.
 */
export interface FinishTrack {
  armed: boolean;
  idx: number;
  count: number;
  ended: boolean;
}

export function startTrack(idx: number, count: number, ended = false): FinishTrack {
  return { armed: true, idx, count, ended };
}

export function trackFinish(
  t: FinishTrack,
  idx: number,
  count: number,
  ended: boolean,
): { track: FinishTrack; finished: boolean } {
  const steppedOntoLast = count >= 2 && t.count === count && t.idx === count - 2 && idx === count - 1;
  const playedToEnd = ended && !t.ended;
  const finished = t.armed && (steppedOntoLast || playedToEnd);
  const armed = finished ? false : t.armed || idx === 0;
  return { track: { armed, idx, count, ended }, finished };
}

// ---- Storage wrappers ------------------------------------------------------------

export const REVEAL_KEY = "alight:reveal";

function defaultStore(): KV | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/**
 * The device's reveal state. On the first load after this shipped (nothing
 * stored) it decides from the song history and stores the decision, so it is
 * made once. Storage that cannot be read or written shows everything.
 */
export function loadReveal(store: KV | null = defaultStore()): RevealState {
  if (!store) return FULL;
  try {
    const stored = parseReveal(store.getItem(REVEAL_KEY));
    if (stored) return stored;
    const decided = decide(store.getItem(RECENT_KEY));
    store.setItem(REVEAL_KEY, serialize(decided));
    return decided;
  } catch {
    return FULL;
  }
}

export function saveReveal(s: RevealState, store: KV | null = defaultStore()): void {
  if (!store) return;
  try {
    store.setItem(REVEAL_KEY, serialize(s));
  } catch {
    /* storage full or disabled - the progress just won't persist */
  }
}
