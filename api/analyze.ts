// Serverless proxy: Alight -> the self-hosted ChordMini backend.
//
//   POST /api/analyze   { "youtubeUrl": "https://..." }   (application/json)
//   POST /api/analyze   <raw audio bytes>                  (audio/* or octet-stream)
//                       with ?title=&artist= for the lyrics lookup
//
// Returns the ChordMini analysis the client's fromChordMini() maps to a Timeline:
//   { chords, beats, lyrics, meta: { title, artist, duration } }
//
// The browser cannot call the backend directly (the backend holds no auth of its
// own - the bearer token gates it at nginx, and that token must never reach the
// client). So this server hop holds CHORDMINI_TOKEN and talks to CHORDMINI_URL.
// Protection is the app's own gate, not Vercel Password Protection: every request
// must carry the x-alight-gate header matching ALIGHT_PASSWORD (api/_lib/gate.ts),
// checked on every call, before any call to the chord service. With ALIGHT_PASSWORD
// unset or blank the route answers 503 and rejects everything, so a deployment
// that sets no password (the hosted public-only build) cannot reach the backend.
//
// Flow (sequential - the backend runs a single worker):
//   YouTube: yt-download -> recognize-chords -> detect-beats   (no lyrics, no re-serve)
//   Upload:  recognize-chords -> detect-beats -> lrclib-lyrics (the user's own file)
// Download + chords are required; beats are best-effort. An imported YouTube
// recording is analysed transiently and never served back to the browser, and
// its (licensed) lyrics are never fetched - only the user's own uploads get a
// lyrics lookup. So nothing copyrighted leaves this proxy for an imported song.

import type { VercelRequest, VercelResponse } from "@vercel/node";
import { checkHeaderGate } from "./_lib/gate.js";
import { clientIp, createLimiter } from "./_lib/rate.js";

// Pro plan: allow a long synchronous analysis. yt-download caps song length, so
// this bounds a full-song CPU analysis comfortably.
export const config = { maxDuration: 300 };

// Admin gate: the same password as the app's gate screen (ALIGHT_PASSWORD),
// so synced lyrics cannot be fetched by calling this function directly.
// Fail-closed: an unconfigured deployment rejects everything.
const CHORD_DETECTOR = "chord-cnn-lstm";
const BEAT_DETECTOR = "madmom";
const DOWNLOAD_TIMEOUT_MS = 290_000;
const ANALYSE_TIMEOUT_MS = 250_000;
const LYRICS_TIMEOUT_MS = 20_000;
// Uploads arrive base64-encoded inside the JSON body (Vercel only reliably
// parses JSON), so the decoded audio must leave room for the ~33% base64
// inflation under Vercel's ~4.5MB body limit.
const MAX_UPLOAD_BYTES = 3_200_000;

interface YtDownload {
  audio_path: string;
  title?: string;
  artist?: string;
  duration?: number;
}

function backendBase(): string | null {
  const url = process.env.CHORDMINI_URL;
  return url ? url.replace(/\/$/, "") : null;
}

function authHeader(): Record<string, string> {
  const token = process.env.CHORDMINI_TOKEN;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function fail(res: VercelResponse, status: number, code: string, message: string): void {
  res.status(status).json({ error: message, code });
}

// Best-effort in-memory rate limit, per end-user IP. Vercel may run several
// instances, so this caps a single warm instance (it reliably stops accidental
// rapid re-submits and a single abusive session; a distributed attacker can hit
// cold instances). The hard GPU cap is the backend's nginx limit (12 r/m); this
// layer adds per-user fairness so one user can't drain that shared budget.
// Robust cross-instance limiting would need a shared store (Vercel KV / Upstash).
// Wrong passwords have their own budget (api/_lib/gate.ts).
const analyses = createLimiter(5, 600_000); // 5 analyses per 10 minutes, per IP

async function postJson(path: string, body: unknown, timeoutMs: number): Promise<{ status: number; json: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const r = await fetch(`${backendBase()}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeader() },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    let json: unknown = null;
    try {
      json = await r.json();
    } catch {
      json = null;
    }
    return { status: r.status, json };
  } finally {
    clearTimeout(timer);
  }
}

async function postForm(path: string, fields: Record<string, string>, timeoutMs: number): Promise<{ status: number; json: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    const r = await fetch(`${backendBase()}${path}`, {
      method: "POST",
      headers: authHeader(),
      body: form,
      signal: controller.signal,
    });
    let json: unknown = null;
    try {
      json = await r.json();
    } catch {
      json = null;
    }
    return { status: r.status, json };
  } finally {
    clearTimeout(timer);
  }
}

async function postAudio(path: string, audio: Buffer, fields: Record<string, string>, timeoutMs: number, ext = "mp3"): Promise<{ status: number; json: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const form = new FormData();
    const safeExt = /^[a-z0-9]{2,5}$/i.test(ext) ? ext.toLowerCase() : "mp3";
    const mime = safeExt === "m4a" ? "audio/mp4" : safeExt === "webm" ? "audio/webm" : safeExt === "ogg" || safeExt === "opus" ? "audio/ogg" : "audio/mpeg";
    form.append("file", new Blob([new Uint8Array(audio)], { type: mime }), `upload.${safeExt}`);
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    const r = await fetch(`${backendBase()}${path}`, {
      method: "POST",
      headers: authHeader(),
      body: form,
      signal: controller.signal,
    });
    let json: unknown = null;
    try {
      json = await r.json();
    } catch {
      json = null;
    }
    return { status: r.status, json };
  } finally {
    clearTimeout(timer);
  }
}

/** chords + beats for an audio reference, plus lyrics when artist/title are known. */
async function analyse(
  res: VercelResponse,
  chordCall: () => Promise<{ status: number; json: unknown }>,
  beatCall: () => Promise<{ status: number; json: unknown }>,
  title: string,
  artist: string,
  duration: number,
  fetchLyrics: boolean,
): Promise<void> {
  const chords = await chordCall();
  if (chords.status !== 200 || !chords.json) {
    return fail(res, 502, "analysis_failed", "The chord analysis failed for that audio.");
  }

  // Beats and lyrics are best-effort; a missing piece still yields a usable timeline.
  let beats: unknown = null;
  try {
    const b = await beatCall();
    if (b.status === 200) beats = b.json;
  } catch {
    /* keep beats null */
  }

  // Lyrics are licensed content. Only looked up for the user's own uploads, never
  // for an imported YouTube recording (handleYoutube passes fetchLyrics: false).
  let lyrics: unknown = null;
  if (fetchLyrics && title) {
    try {
      const l = await postJson("/api/lrclib-lyrics", { artist, title }, LYRICS_TIMEOUT_MS);
      if (l.status === 200) lyrics = l.json;
    } catch {
      /* keep lyrics null */
    }
  }

  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ chords: chords.json, beats, lyrics, meta: { title, artist, duration } });
}

async function handleYoutube(res: VercelResponse, youtubeUrl: string): Promise<void> {
  const dl = await postJson("/api/alight/yt-download", { url: youtubeUrl }, DOWNLOAD_TIMEOUT_MS);
  if (dl.status !== 200 || !dl.json || typeof (dl.json as YtDownload).audio_path !== "string") {
    const j = dl.json as { error?: string; detail?: string } | null;
    // YouTube increasingly blocks datacenter IPs with a bot check; point the user
    // at the upload path, which does not touch YouTube.
    const blocked = /not a bot|sign in to confirm|cookies/i.test(`${j?.detail ?? ""} ${j?.error ?? ""}`);
    return fail(
      res,
      502,
      "download_failed",
      blocked
        ? "YouTube blocked the download from the server. Upload the audio file instead."
        : j?.error || "Could not fetch audio for that link.",
    );
  }
  const d = dl.json as YtDownload;
  const audioPath = d.audio_path;
  await analyse(
    res,
    () => postForm("/api/recognize-chords", { audio_path: audioPath, detector: CHORD_DETECTOR }, ANALYSE_TIMEOUT_MS),
    () => postForm("/api/detect-beats", { audio_path: audioPath, detector: BEAT_DETECTOR }, ANALYSE_TIMEOUT_MS),
    d.title || "",
    d.artist || "",
    Number(d.duration) || 0,
    false, // imported recording: never serve it back, never fetch its lyrics
  );
}

async function handleUpload(res: VercelResponse, audio: Buffer, title: string, artist: string, ext: string): Promise<void> {
  if (audio.length === 0) return fail(res, 400, "bad_request", "Empty upload.");
  if (audio.length > MAX_UPLOAD_BYTES) {
    return fail(res, 413, "too_large", "That file is too large (about 3MB max here). Try a shorter clip or a lower-bitrate file.");
  }
  await analyse(
    res,
    () => postAudio("/api/recognize-chords", audio, { detector: CHORD_DETECTOR }, ANALYSE_TIMEOUT_MS, ext),
    () => postAudio("/api/detect-beats", audio, { detector: BEAT_DETECTOR }, ANALYSE_TIMEOUT_MS, ext),
    title,
    artist,
    0,
    true, // the user's own upload: a lyrics lookup by title is fine
  );
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== "POST") return fail(res, 405, "bad_request", "Use POST.");
  const refusal = checkHeaderGate(req);
  if (refusal) return fail(res, refusal.status, refusal.code, refusal.message);
  const ip = clientIp(req);
  if (analyses.limited(ip)) {
    return fail(res, 429, "rate_limited", "You've analysed a lot of songs just now. Give it a minute, or pick one of the free songs to play right away.");
  }
  analyses.hit(ip);
  if (!backendBase() || !process.env.CHORDMINI_TOKEN) {
    return fail(res, 503, "not_configured", "Audio analysis is not configured on this deployment.");
  }

  // The client always sends JSON: { youtubeUrl } or { audioBase64, title, artist }.
  // Vercel only reliably parses JSON bodies, so uploads ride base64-in-JSON.
  try {
    const body = (req.body ?? {}) as {
      youtubeUrl?: string;
      audioBase64?: string;
      title?: string;
      artist?: string;
      ext?: string;
    };
    if (typeof body.audioBase64 === "string" && body.audioBase64.length > 0) {
      const audio = Buffer.from(body.audioBase64, "base64");
      return await handleUpload(res, audio, (body.title || "").trim(), (body.artist || "").trim(), (body.ext || "mp3").trim());
    }
    const url = (body.youtubeUrl || "").trim();
    if (url) return await handleYoutube(res, url);
    return fail(res, 400, "bad_request", "Provide a youtubeUrl or an audio file.");
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    if (aborted) return fail(res, 504, "timeout", "The analysis took too long. Try a shorter song.");
    console.error("analyze: unexpected error", err instanceof Error ? `${err.name}: ${err.message}` : String(err));
    return fail(res, 502, "upstream_error", "The analysis service had a problem.");
  }
}
