// Client for the local helper (scripts/local-helper.mjs): type a song title, get
// its opening chords as a { song, timeline }. The helper runs on the player's own
// machine because YouTube blocks datacenter IPs; see the header of that script.

import { fromChordMini, timelineSymbols, type ChordMiniChord } from "../music/timeline.ts";
import type { SongVersion } from "../music/types.ts";
import type { AnalyzeResult } from "./analyze.ts";
import { cleanTitle } from "./analyze.ts";

const HELPER_URL = "http://127.0.0.1:8474/opening";

interface HelperReply {
  error?: string;
  title?: string;
  videoId?: string;
  chords?: ChordMiniChord[];
  alternatives?: SongVersion[];
}

async function callHelper(body: object, signal?: AbortSignal): Promise<{ ok: true; data: HelperReply } | { ok: false; error: string }> {
  let res: Response;
  try {
    res = await fetch(HELPER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch {
    if (signal?.aborted) return { ok: false, error: "Cancelled." };
    return { ok: false, error: "The local helper is not running. Stop this server and start Alight with: npm run alight" };
  }
  const data = (await res.json().catch(() => ({}))) as HelperReply;
  if (!res.ok) return { ok: false, error: data.error || `Lookup failed (${res.status}).` };
  return { ok: true, data };
}

export async function openingChordsForTitle(query: string, signal?: AbortSignal): Promise<AnalyzeResult> {
  const r = await callHelper({ query }, signal);
  if (!r.ok) return r;
  return toOpeningResult(query, r.data.title, r.data.chords, { videoId: r.data.videoId, alternatives: r.data.alternatives });
}

/** Swap to another version from `versions`: analyse exactly that video, keep the list. */
export async function openingChordsForVersion(
  query: string,
  versions: SongVersion[],
  versionId: string,
  signal?: AbortSignal,
): Promise<AnalyzeResult> {
  const title = versions.find((v) => v.id === versionId)?.title;
  const r = await callHelper({ videoId: versionId, title }, signal);
  if (!r.ok) return r;
  return toOpeningResult(query, r.data.title, r.data.chords, { videoId: versionId, versions });
}

/** Split a YouTube "Artist - Title" (dropping repeated segments) into its two parts. */
export function splitArtistTitle(raw: string): { artist: string; title: string } {
  const parts = cleanTitle(raw).split(/\s+[-–—]\s+/).map((p) => p.trim()).filter(Boolean);
  const uniq = parts.filter((p, i) => parts.findIndex((q) => q.toLowerCase() === p.toLowerCase()) === i);
  if (uniq.length < 2) return { artist: "", title: uniq[0] ?? "" };
  return { artist: uniq[0], title: uniq[1] };
}

interface VersionInfo {
  videoId?: string;
  /** Helper's other search hits (the version in use is added here). */
  alternatives?: SongVersion[];
  /** An already-built list, kept as-is when swapping versions. */
  versions?: SongVersion[];
}

/** Map the helper's chord list to a playable { song, timeline } of every chord it heard. */
export function toOpeningResult(
  query: string,
  title: string | undefined,
  chords: ChordMiniChord[] | undefined,
  info: VersionInfo = {},
): AnalyzeResult {
  const full = fromChordMini({ chords: { chords: chords ?? [] } });
  const kept = full.chords;
  const timeline = { ...full, chords: kept, duration: kept.length ? kept[kept.length - 1].end : 0 };
  if (timeline.chords.length === 0) return { ok: false, error: "No chords were found for that song." };
  const { artist, title: name } = splitArtistTitle(title ?? "");

  const versions =
    info.versions ??
    (info.videoId && info.alternatives?.length
      ? [{ id: info.videoId, title: title ?? "", channel: "", duration: 0 }, ...info.alternatives]
      : undefined);

  return {
    ok: true,
    timeline,
    song: {
      title: name || query,
      artist,
      capoNote: "",
      chords: timelineSymbols(timeline),
      source: "youtube",
      ...(versions ? { versions, versionId: info.videoId } : {}),
    },
  };
}
