// Local-only helper: "type a song, get its opening chords".
//
//   npm run helper        (listens on 127.0.0.1:8474)
//   POST /opening  { "query": "Let It Be The Beatles" }
//     -> { title, videoId, chords: [{ chord, start, end, confidence }],
//          alternatives: [{ id, title, channel, duration }] }
//   POST /opening  { "videoId": "<an id from alternatives>" }   (same shape, no alternatives)
//
// Why it runs on the player's own machine: YouTube blocks datacenter IPs (the VPS
// and Vercel both hit "confirm you're not a bot"), but a home connection is fine.
// Flow: yt-dlp pulls a short clip of the top YouTube match -> scp to the chord
// server named by ALIGHT_VPS (user@host) -> the self-hosted ChordMini container
// recognises the chords -> the clip is deleted on both ends. The audio is analysed transiently and never served back to the
// browser, so the legal posture in docs/v2/PROJECT-PLAN.md still holds.
//
// With ALIGHT_LOCAL_CHORDS=1 (npm run alight) it also serves the routes the client calls on
// Vercel, with the same request and reply shapes, so the app runs with no VPS and no Vercel:
//   POST /api/analyze        { youtubeUrl } or { audioBase64, ext, title, artist }
//   GET  /api/youtube-search ?q=  (yt-dlp ytsearch, no API key)
//   POST /api/gate-verify    always { ok: true }
//
// Needs on PATH: yt-dlp, ffmpeg (plus ssh, scp with key auth to ALIGHT_VPS unless ALIGHT_LOCAL_CHORDS=1).

import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { mkdtemp, rm, readdir, readFile, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { cacheKey, isCacheable, loadCache, saveCache } from "./helper-cache.mjs";
import { parseReply } from "./helper-reply.mjs";
import { recogniseLocal } from "./helper-local.mjs";
import { parseFlatSearch, rankCandidates } from "./helper-search.mjs";
import {
  MAX_ANALYZE_BODY, MAX_SEARCH_RESULTS, VIDEO_ID, cleanArtist, okHost, parseAnalyzeBody, parseSearchQuery,
  searchReply, shapeAnalysis,
} from "./helper-api.mjs";

const run = promisify(execFile);
const PORT = Number(process.env.ALIGHT_HELPER_PORT || 8474);
const VPS = (process.env.ALIGHT_VPS || "").trim();
// 0 = analyse the whole song (the default). A positive value analyses only that many
// seconds from the start; the accuracy eval sets 40 so its numbers stay comparable.
const CLIP_SECONDS = Number(process.env.ALIGHT_CLIP_SECONDS ?? 0);
const MAX_SONG_SECONDS = 900; // longer videos (mixes, live sets) are refused, not analysed
const MAX_QUERY = 200;
// ALIGHT_LOCAL_CHORDS=1 runs the chord model on this machine (chord-service/) instead of
// sending the audio to the VPS, so the device needs no SSH key. See docs/local-chords/PLAN.md.
const LOCAL_CHORDS = process.env.ALIGHT_LOCAL_CHORDS === "1";
if (!LOCAL_CHORDS && !VPS) {
  console.error("No chord server set. Run `npm run alight` to recognise chords on this machine, or set ALIGHT_VPS=user@host.");
  process.exit(1);
}
const CACHE_FILE = process.env.ALIGHT_HELPER_CACHE || join(homedir(), ".alight", CLIP_SECONDS > 0 ? "helper-cache.json" : "helper-cache-full.json");
const cache = await loadCache(CACHE_FILE);

function okOrigin(origin) {
  return !origin || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}

const ALTERNATIVES = 3;

// Flat search (titles and durations only, no download) so a cover or live
// version can be ranked below the record before any audio is fetched.
async function flatSearch(query, count) {
  // The "ytsearchN:" prefix keeps a query that starts with "-" from being read as an option.
  const { stdout } = await run(
    "yt-dlp",
    ["--flat-playlist", "--dump-json", "--no-warnings", `ytsearch${count}:${query}`],
    { timeout: 60_000, maxBuffer: 10_000_000 },
  );
  return parseFlatSearch(stdout);
}

async function searchCandidates(query) {
  return rankCandidates(query, await flatSearch(query, 8));
}

// The ChordMini container allows 2 recognitions a minute ("heavy_processing" in
// its config.py) and answers the next with a 429 JSON error. That body used to be
// read as "no chords", so every third lookup in a minute failed (found 2026-10-16
// in the accuracy eval). Wait out the window, and report any other backend error as one.
const RATE_LIMIT_TRIES = 4;
const RATE_LIMIT_WAIT_MS = 20_000;

async function recognise(cmd) {
  for (let attempt = 1; ; attempt++) {
    const { stdout } = await run("ssh", [VPS, cmd], { timeout: 300_000, maxBuffer: 50_000_000 });
    const { status, body } = parseReply(stdout);
    if (status === 200) return JSON.parse(body);
    if (status === 429 && attempt < RATE_LIMIT_TRIES) {
      await new Promise((r) => setTimeout(r, RATE_LIMIT_WAIT_MS));
      continue;
    }
    throw new Error(
      status === 429 ? "The chord service is busy. Try again in a minute." : `The chord service failed (HTTP ${status}).`,
    );
  }
}

async function clipChords(target, from, clipSeconds = CLIP_SECONDS) {
  const id = randomBytes(8).toString("hex");
  const dir = await mkdtemp(join(tmpdir(), "alight-"));
  const remote = `/tmp/alight-${id}.mp3`;
  try {
    const ytdlpArgs = [
      "--no-playlist", "-x", "--audio-format", "mp3",
      ...(clipSeconds > 0
        ? ["--download-sections", `*${from}-${from + clipSeconds}`]
        : ["--match-filter", `duration<${MAX_SONG_SECONDS}`]),
      // The title also goes to a UTF-8 file: --print on stdout is mangled for non-ASCII on Windows consoles.
      "--print", "%(title)s", "--no-simulate",
      "--print-to-file", "%(title)s\t%(channel)s\t%(duration)s", join(dir, "meta.txt"),
      "-o", join(dir, "clip.%(ext)s"),
      target,
    ];
    // yt-dlp's ffmpeg step crashes at random here (about 1 run in 4, measured
    // 2026-10-16 on the same video); the identical command succeeds on a retry.
    let stdout = "";
    for (let attempt = 1; ; attempt++) {
      try {
        ({ stdout } = await run("yt-dlp", ytdlpArgs, { timeout: 240_000 }));
        break;
      } catch (err) {
        if (attempt >= 3) throw err;
      }
    }
    const meta = (await readFile(join(dir, "meta.txt"), "utf8").catch(() => "")).split("\n")[0].split("\t");
    const title = (meta[0] || "").trim() || stdout.split("\n").map((l) => l.trim()).find(Boolean) || "Untitled";
    const clip = (await readdir(dir)).find((f) => f.endsWith(".mp3"));
    if (!clip) throw new Error("No audio came back for that search.");

    let parsed;
    if (LOCAL_CHORDS) {
      parsed = await recogniseLocal(join(dir, clip));
    } else {
      await run("scp", ["-q", join(dir, clip), `${VPS}:${remote}`], { timeout: 120_000 });
      const cmd =
        `curl -s -m 280 -w '\\n%{http_code}' -X POST -F file=@${remote} -F chord_dict=large_voca -F model=chord-cnn-lstm ` +
        `http://127.0.0.1:8473/api/recognize-chords`;
      parsed = await recognise(cmd);
    }
    const real = Array.isArray(parsed.chords) ? parsed.chords.filter((c) => c.chord !== "N") : [];
    return { title, artist: cleanArtist(meta[1]), duration: Number(meta[2]) || 0, chords: real.length ? parsed.chords : [] };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
    // Best-effort remote cleanup if the pipeline failed after the upload.
    if (!LOCAL_CHORDS) run("ssh", [VPS, `rm -f ${remote}`], { timeout: 20_000 }).catch(() => {});
  }
}

// A long intro, a spoken lead-in or silence leaves the first clip with no chords
// (Clocks' music video, for one), so fall back to a clip from 30s in.
async function openingChords(target) {
  const first = await clipChords(target, 0);
  if (first.chords.length) return first;
  if (CLIP_SECONDS <= 0) throw new Error("No chords were found.");
  const second = await clipChords(target, 30);
  if (!second.chords.length) throw new Error("No chords were found.");
  return second;
}

const watchUrl = (id) => `https://www.youtube.com/watch?v=${id}`;

// A typed query: rank the search hits, analyse the best, and hand back the next
// few so the player can swap to another version.
async function lookupByQuery(query) {
  const ranked = await searchCandidates(query);
  if (!ranked.length) throw new Error("No YouTube match.");
  const [top, ...rest] = ranked;
  const result = await openingChords(watchUrl(top.id));
  // The search JSON carries the title intact; yt-dlp's --print output is mangled
  // for non-ASCII characters on Windows consoles.
  return { title: top.title, chords: result.chords, videoId: top.id, alternatives: rest.slice(0, ALTERNATIVES) };
}

// A pick from that list: analyse exactly that video (the client sends the title
// it already has, for the same reason).
async function lookupByVideo(videoId, title) {
  const result = await openingChords(watchUrl(videoId));
  return { title: title || result.title, chords: result.chords, videoId };
}


// ---- /api/* : the same contract as the Vercel functions in api/, served locally ----
// The client (src/youtube/analyze.ts, YoutubeSearch.tsx, gate.ts) calls these paths with the
// same bodies and reads the same replies, so it needs no local-mode branches. `npm run alight`
// has Vite forward /api/* here. Errors are { error, code } like the Vercel handlers.

const YT_BLOCKED = /not a bot|sign in to confirm|cookies/i;
const MAX_CONCURRENT_SEARCHES = 2;

// An uploaded file of any container goes through ffmpeg to a mono wav first, so the
// recogniser never has to decode m4a/webm/ogg itself.
async function chordsFromUpload(audio, ext) {
  const dir = await mkdtemp(join(tmpdir(), "alight-up-"));
  try {
    const src = join(dir, `upload.${ext}`);
    const wav = join(dir, "audio.wav");
    await writeFile(src, audio);
    await run("ffmpeg", ["-y", "-v", "error", "-i", src, "-vn", "-ac", "1", "-ar", "22050", wav], { timeout: 120_000 });
    const parsed = await recogniseLocal(wav);
    return Array.isArray(parsed.chords) ? parsed.chords : [];
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

/** Map a failed analysis to the { status, code, error } the client shows. */
function analysisFailure(err) {
  const detail = `${err?.stderr ?? ""} ${err?.message ?? ""}`;
  if (YT_BLOCKED.test(detail)) {
    return { status: 502, code: "download_failed", error: "YouTube blocked the download. Upload the audio file instead." };
  }
  if (err?.code === "ENOENT") {
    return { status: 503, code: "not_configured", error: "yt-dlp or ffmpeg is not installed. Run setup-all.ps1." };
  }
  if (/not set up/.test(detail)) return { status: 503, code: "not_configured", error: String(err.message) };
  if (err?.killed || err?.signal === "SIGTERM") {
    return { status: 504, code: "timeout", error: "The analysis took too long. Try a shorter song." };
  }
  return { status: 502, code: "analysis_failed", error: "The chord analysis failed for that audio." };
}

async function readBody(req, limit) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > limit) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

let busy = false; // the chord model runs one analysis at a time
let searches = 0;

createServer(async (req, res) => {
  const origin = req.headers.origin;
  const cors = {
    "Access-Control-Allow-Origin": origin || "http://localhost",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-alight-gate",
    "Cache-Control": "no-store",
    "Content-Type": "application/json",
  };
  const send = (status, body) => { res.writeHead(status, cors); res.end(JSON.stringify(body)); };
  const fail = (status, code, error) => send(status, { error, code });

  if (!okOrigin(origin) || !okHost(req.headers.host)) return send(403, { error: "Origin not allowed." });
  if (req.method === "OPTIONS") return send(204, {});
  const path = (req.url || "").split("?")[0];

  // The password gate has no meaning on your own machine: always open.
  if (path === "/api/gate-verify") {
    if (req.method !== "POST") return send(405, { ok: false });
    return send(200, { ok: true });
  }

  if (path === "/api/youtube-search") {
    if (req.method !== "GET") return fail(405, "bad_request", "Use GET.");
    const parsed = parseSearchQuery(req.url);
    if (!parsed.ok) return fail(parsed.status, parsed.code, parsed.error);
    if (searches >= MAX_CONCURRENT_SEARCHES) return fail(429, "rate_limited", "Still searching - try again in a moment.");
    searches++;
    try {
      return send(200, searchReply(await flatSearch(parsed.q, MAX_SEARCH_RESULTS)));
    } catch (err) {
      console.error("youtube-search failed:", String(err?.message || err).slice(0, 300));
      return fail(502, "upstream_error", "YouTube search failed.");
    } finally {
      searches--;
    }
  }

  if (path === "/api/analyze") {
    if (req.method !== "POST") return fail(405, "bad_request", "Use POST.");
    if (busy) return fail(429, "rate_limited", "Still working on the last song - try again in a moment.");
    const raw = await readBody(req, MAX_ANALYZE_BODY);
    if (raw === null) return fail(413, "too_large", "That file is too large (60MB max).");
    const parsed = parseAnalyzeBody(raw);
    if (!parsed.ok) return fail(parsed.status, parsed.code, parsed.error);
    if (parsed.kind === "upload" && !LOCAL_CHORDS) {
      return fail(503, "not_configured", "Uploads need local chord recognition. Start the helper with ALIGHT_LOCAL_CHORDS=1 (npm run alight).");
    }
    if (busy) return fail(429, "rate_limited", "Still working on the last song - try again in a moment.");

    const key = `an:${parsed.videoId}`;
    if (parsed.kind === "youtube") {
      const hit = cache.get(key);
      if (hit) return send(200, shapeAnalysis(hit));
    }
    busy = true;
    try {
      if (parsed.kind === "youtube") {
        // The whole song (clipSeconds 0), whatever ALIGHT_CLIP_SECONDS says for the opening lookup.
        const r = await clipChords(watchUrl(parsed.videoId), 0, 0);
        const result = { title: r.title, artist: r.artist, duration: r.duration, chords: r.chords, videoId: parsed.videoId };
        if (isCacheable(result)) {
          cache.set(key, result);
          saveCache(CACHE_FILE, cache).catch((e) => console.error("cache save failed:", String(e.message || e)));
        }
        return send(200, shapeAnalysis(result));
      }
      const chords = await chordsFromUpload(parsed.audio, parsed.ext);
      return send(200, shapeAnalysis({ chords, title: parsed.title, artist: parsed.artist }));
    } catch (err) {
      console.error("analyze failed:", String(err?.stderr || err?.message || err).slice(0, 300));
      const f = analysisFailure(err);
      return fail(f.status, f.code, f.error);
    } finally {
      busy = false;
    }
  }

  if (req.method !== "POST" || path !== "/opening") return send(404, { error: "Not found." });
  if (busy) return send(429, { error: "Still working on the last song - try again in a moment." });

  const raw = await readBody(req, 4096);
  if (raw === null) return send(413, { error: "Too large." });
  let query = "";
  let videoId = "";
  let pickedTitle = "";
  try {
    const body = JSON.parse(raw);
    query = String(body.query || "").trim();
    videoId = String(body.videoId || "").trim();
    pickedTitle = String(body.title || "").trim().slice(0, 300);
  } catch { /* falls through */ }
  if (videoId && !VIDEO_ID.test(videoId)) return send(400, { error: "Bad video id." });
  if (!videoId && (!query || query.length > MAX_QUERY)) return send(400, { error: "Type a song title (and artist if you know it)." });

  const key = videoId ? `id:${videoId}` : cacheKey(query);
  const hit = cache.get(key);
  if (hit) return send(200, hit);

  busy = true;
  try {
    const result = videoId ? await lookupByVideo(videoId, pickedTitle) : await lookupByQuery(query);
    if (isCacheable(result)) {
      cache.delete(key); // re-insert so it counts as the newest entry
      cache.set(key, result);
      // Swapping back to this version later should be instant too.
      const idKey = `id:${result.videoId}`;
      if (!cache.has(idKey)) cache.set(idKey, { title: result.title, chords: result.chords, videoId: result.videoId });
      saveCache(CACHE_FILE, cache).catch((e) => console.error("cache save failed:", String(e.message || e)));
    }
    send(200, result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("opening failed:", msg.slice(0, 300));
    send(502, { error: "Could not get chords for that song. Try adding the artist's name." });
  } finally {
    busy = false;
  }
}).listen(PORT, "127.0.0.1", () => console.log(`Alight helper on http://127.0.0.1:${PORT}`));
