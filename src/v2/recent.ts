// Home's memory of what the player did last: the songs they looked up (title
// lookups and imports, newest first), the searches they typed, and the song they
// played last. One small JSON blob in localStorage. Pure functions do the work so
// node:test can cover them; the thin storage wrappers at the bottom swallow every
// storage error (private mode, quota) and fall back to an empty state.
//
// Only titles, artists and chord data are kept - never audio, lyrics or video ids.

import type { Timeline, TimedChord } from "../music/timeline.ts";
import type { Song } from "../music/types.ts";

export const MAX_SONGS = 8;
export const MAX_SEARCHES = 5;

/** A song the player looked up, trimmed to what Play needs to open it again. */
export interface RecentSong {
  title: string;
  artist: string;
  capoNote: string;
  chords: string[];
  /** Timed chords for play-along, when the lookup had them. */
  timed: { duration: number; chords: TimedChord[] } | null;
}

/** The song played last: a library id, or a looked-up song matched by title + artist. */
export interface LastPlayed {
  title: string;
  artist: string;
  libraryId: string | null;
  /** Chord index reached last time (0-based) and how many chords the song has. */
  position?: number;
  total?: number;
  /** When it was last played, in ms. Missing on a song stored before times were kept. */
  when?: number;
}

export interface RecentState {
  songs: RecentSong[];
  searches: string[];
  last: LastPlayed | null;
}

export const EMPTY: RecentState = { songs: [], searches: [], last: null };

const sameSong = (a: { title: string; artist: string }, b: { title: string; artist: string }) =>
  a.title.trim().toLowerCase() === b.title.trim().toLowerCase() &&
  a.artist.trim().toLowerCase() === b.artist.trim().toLowerCase();

/** Trim a Song (+ timeline) to the stored shape. Drops lyrics, beats, versions and any figure data. */
export function toRecentSong(song: Song, timeline: Timeline | null | undefined): RecentSong {
  return {
    title: song.title,
    artist: song.artist,
    capoNote: song.capoNote ?? "",
    chords: [...song.chords],
    timed: timeline && timeline.chords.length
      ? { duration: timeline.duration, chords: timeline.chords.map((c) => ({ symbol: c.symbol, start: c.start, end: c.end })) }
      : null,
  };
}

/** Rebuild what onLoad takes from a stored song. */
export function fromRecentSong(r: RecentSong): { song: Song; timeline: Timeline | null } {
  const song: Song = { title: r.title, artist: r.artist, capoNote: r.capoNote, chords: [...r.chords] };
  const timeline: Timeline | null = r.timed
    ? { duration: r.timed.duration, chords: r.timed.chords.map((c) => ({ ...c })), lyrics: [], beats: null, source: "analysis" }
    : null;
  return { song, timeline };
}

/** Put a looked-up song first, dropping an older copy of it and anything past MAX_SONGS. */
export function addSong(state: RecentState, song: RecentSong): RecentState {
  const rest = state.songs.filter((s) => !sameSong(s, song));
  return { ...state, songs: [song, ...rest].slice(0, MAX_SONGS) };
}

/** Put a search first (case-insensitive de-dupe), ignoring blanks. */
export function addSearch(state: RecentState, query: string): RecentState {
  const q = query.trim().replace(/\s+/g, " ");
  if (!q) return state;
  const rest = state.searches.filter((s) => s.toLowerCase() !== q.toLowerCase());
  return { ...state, searches: [q, ...rest].slice(0, MAX_SEARCHES) };
}

export function setLast(state: RecentState, last: LastPlayed): RecentState {
  // Reopening the same song keeps where the player got to; a different song starts fresh.
  const keep = state.last && sameSong(state.last, last) ? state.last : null;
  return {
    ...state,
    last: keep && last.position === undefined ? { ...last, position: keep.position, total: keep.total } : last,
  };
}

/** Note how far into the last-played song the player got. Ignored if another song is current. */
export function withPosition(state: RecentState, song: { title: string; artist: string }, index: number, total: number, when = state.last?.when): RecentState {
  if (!state.last || !sameSong(state.last, song)) return state;
  return { ...state, last: { ...state.last, position: index, total, ...(when === undefined ? {} : { when }) } };
}

const isStr = (v: unknown): v is string => typeof v === "string";

function validSong(v: unknown): v is RecentSong {
  if (!v || typeof v !== "object") return false;
  const s = v as Record<string, unknown>;
  if (!isStr(s.title) || !isStr(s.artist) || !isStr(s.capoNote)) return false;
  if (!Array.isArray(s.chords) || !s.chords.every(isStr)) return false;
  if (s.timed === null) return true;
  const t = s.timed as Record<string, unknown> | undefined;
  return (
    !!t &&
    typeof t.duration === "number" &&
    Array.isArray(t.chords) &&
    t.chords.every(
      (c) => !!c && isStr((c as TimedChord).symbol) && typeof (c as TimedChord).start === "number" && typeof (c as TimedChord).end === "number",
    )
  );
}

/** Parse the stored JSON, keeping only well-formed parts. Never throws. */
export function parse(raw: string | null): RecentState {
  if (!raw) return EMPTY;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return EMPTY;
  }
  if (!data || typeof data !== "object") return EMPTY;
  const d = data as Record<string, unknown>;
  const songs = Array.isArray(d.songs) ? d.songs.filter(validSong).slice(0, MAX_SONGS) : [];
  const searches = Array.isArray(d.searches) ? d.searches.filter(isStr).slice(0, MAX_SEARCHES) : [];
  const l = d.last as Record<string, unknown> | null | undefined;
  const last =
    l && isStr(l.title) && isStr(l.artist) && (l.libraryId === null || isStr(l.libraryId))
      ? {
          title: l.title,
          artist: l.artist,
          libraryId: l.libraryId,
          ...(typeof l.position === "number" && typeof l.total === "number" ? { position: l.position, total: l.total } : {}),
          ...(typeof l.when === "number" ? { when: l.when } : {}),
        }
      : null;
  return { songs, searches, last };
}

/** Find the stored song a LastPlayed points at (looked-up songs only). */
export function findSong(state: RecentState, last: LastPlayed): RecentSong | undefined {
  return state.songs.find((s) => sameSong(s, last));
}

// ---- Storage wrappers ------------------------------------------------------

export const STORAGE_KEY = "alight:recent";

/** The minimal Storage surface used here, so tests can pass a fake. */
export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStore(): KV | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function readRecent(store: KV | null = defaultStore()): RecentState {
  if (!store) return EMPTY;
  try {
    return parse(store.getItem(STORAGE_KEY));
  } catch {
    return EMPTY;
  }
}

function update(fn: (s: RecentState) => RecentState, store: KV | null = defaultStore()): RecentState {
  const next = fn(readRecent(store));
  if (store) {
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* storage full or disabled - the memory just won't persist */
    }
  }
  return next;
}

/**
 * Remember a song being opened. A library song only becomes "last played"; a
 * looked-up or imported song also joins "Your songs".
 */
export function recordLoad(
  song: Song,
  timeline: Timeline | null | undefined,
  libraryId: string | null,
  store: KV | null = defaultStore(),
  now: number = Date.now(),
): RecentState {
  return update((s) => {
    const withSong = libraryId ? s : addSong(s, toRecentSong(song, timeline));
    return setLast(withSong, { title: song.title, artist: song.artist, libraryId, when: now });
  }, store);
}

export function recordSearch(query: string, store: KV | null = defaultStore()): RecentState {
  return update((s) => addSearch(s, query), store);
}

export function savePosition(
  song: { title: string; artist: string },
  index: number,
  total: number,
  store: KV | null = defaultStore(),
  now: number = Date.now(),
): void {
  update((s) => withPosition(s, song, index, total, now), store);
}

// The Continue card asks to resume; the Play view honours it if it mounts within a
// few seconds. A time window rather than a consume-once flag, so React's double-run of
// mount effects in dev still resumes. Opening a song any other way starts from the top.
export const RESUME_WINDOW_MS = 3000;
let resumeRequestedAt = -Infinity;

export function requestResume(now: number = Date.now()): void {
  resumeRequestedAt = now;
}

/**
 * The chord index to resume at, or 0. A position saved when the song had a
 * different number of steps (it has since gained verses) starts from the top.
 */
export function takeResume(
  song: { title: string; artist: string },
  store: KV | null = defaultStore(),
  now: number = Date.now(),
  total?: number,
): number {
  if (now - resumeRequestedAt > RESUME_WINDOW_MS) return 0;
  const last = readRecent(store).last;
  if (!last || !sameSong(last, song) || !last.position) return 0;
  if (total !== undefined && last.total !== undefined && last.total !== total) return 0;
  return last.position;
}
