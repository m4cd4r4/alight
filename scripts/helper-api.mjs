// Pure parts of the helper's /api/* routes (scripts/local-helper.mjs). They mirror the
// Vercel handlers in api/analyze.ts, api/youtube-search.ts and api/gate-verify.ts so the
// client talks to the helper exactly as it talks to the deployed functions. No I/O here.

export const VIDEO_ID = /^[\w-]{11}$/;
export const MAX_SEARCH_QUERY = 100; // same cap as api/youtube-search.ts
export const MAX_SEARCH_RESULTS = 12;
// The Vercel route allows ~3.2 MB because of its body limit; a local file has no such limit.
export const MAX_UPLOAD_BYTES = 60_000_000;
export const MAX_ANALYZE_BODY = Math.ceil((MAX_UPLOAD_BYTES * 4) / 3) + 4096;

const fail = (status, code, error) => ({ ok: false, status, code, error });

/** Host header must name this machine: stops a DNS-rebinding page reaching the helper. */
export function okHost(host) {
  return !host || /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
}

/** Pull the 11-char id from a watch / youtu.be / shorts / embed / live URL, else null. */
export function videoIdFromUrl(input) {
  let u;
  try {
    u = new URL(String(input).trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  if (host === "youtu.be") {
    const id = u.pathname.slice(1).split("/")[0] || "";
    return VIDEO_ID.test(id) ? id : null;
  }
  if (host === "youtube.com") {
    const v = u.searchParams.get("v");
    if (v && VIDEO_ID.test(v)) return v;
    const m = u.pathname.match(/^\/(shorts|embed|v|live)\/([\w-]{11})(?:$|[/?])/);
    if (m) return m[2];
  }
  return null;
}

/** An upload's file extension as a safe token (it becomes part of a temp file name). */
export function safeExt(ext) {
  return /^[a-z0-9]{2,5}$/i.test(String(ext ?? "")) ? String(ext).toLowerCase() : "mp3";
}

/**
 * Parse the JSON body of POST /api/analyze: { youtubeUrl } or { audioBase64, ext, title, artist }.
 * Returns { ok: true, kind: "youtube", videoId } | { ok: true, kind: "upload", audio, ext, title, artist }
 * | { ok: false, status, code, error } (same codes as api/analyze.ts).
 */
export function parseAnalyzeBody(raw) {
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail(400, "bad_request", "Provide a youtubeUrl or an audio file.");
  }
  if (!body || typeof body !== "object") return fail(400, "bad_request", "Provide a youtubeUrl or an audio file.");

  if (typeof body.audioBase64 === "string" && body.audioBase64.length > 0) {
    if (Math.floor((body.audioBase64.length * 3) / 4) > MAX_UPLOAD_BYTES) {
      return fail(413, "too_large", "That file is too large (60MB max). Try a shorter clip or a lower-bitrate file.");
    }
    const audio = Buffer.from(body.audioBase64, "base64");
    if (audio.length === 0) return fail(400, "bad_request", "Empty upload.");
    return {
      ok: true,
      kind: "upload",
      audio,
      ext: safeExt(typeof body.ext === "string" ? body.ext.trim() : "mp3"),
      title: String(body.title ?? "").trim().slice(0, 300),
      artist: String(body.artist ?? "").trim().slice(0, 300),
    };
  }

  const url = typeof body.youtubeUrl === "string" ? body.youtubeUrl.trim() : "";
  if (url) {
    const videoId = videoIdFromUrl(url);
    if (!videoId) return fail(400, "bad_request", "That does not look like a YouTube link.");
    return { ok: true, kind: "youtube", videoId };
  }
  return fail(400, "bad_request", "Provide a youtubeUrl or an audio file.");
}

/** YouTube's auto-generated music channels read "Artist - Topic". */
export function cleanArtist(channel) {
  return String(channel ?? "").replace(/\s+-\s+Topic$/i, "").trim();
}

/** The /api/analyze reply the client's fromChordMini() reads. Beats and lyrics are not produced locally. */
export function shapeAnalysis({ chords, title = "", artist = "", duration = 0 }) {
  const list = Array.isArray(chords) ? chords : [];
  const end = list.length ? Number(list[list.length - 1].end) || 0 : 0;
  return {
    chords: { chords: list, duration: Number(duration) || end },
    beats: null,
    lyrics: null,
    meta: { title, artist, duration: Number(duration) || end },
  };
}

/** The search term of GET /api/youtube-search?q=...: { ok: true, q } or { ok: false, status, code, error }. */
export function parseSearchQuery(requestUrl) {
  let q = "";
  try {
    q = (new URL(requestUrl, "http://localhost").searchParams.get("q") ?? "").trim();
  } catch {
    /* falls through to the empty-query error */
  }
  if (!q) return fail(400, "bad_request", "Provide a ?q= search query.");
  if (q.length > MAX_SEARCH_QUERY) return fail(400, "bad_request", `Query must be 1 to ${MAX_SEARCH_QUERY} characters.`);
  return { ok: true, q };
}

/** parseFlatSearch() candidates -> the { results } reply of api/youtube-search.ts, in YouTube's order. */
export function searchReply(candidates) {
  const seen = new Set();
  const results = [];
  for (const v of candidates) {
    if (!v || !VIDEO_ID.test(String(v.id)) || !v.title || seen.has(v.id)) continue;
    seen.add(v.id);
    results.push({
      id: v.id,
      title: String(v.title),
      channel: String(v.channel ?? ""),
      thumbnail: `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`,
    });
    if (results.length >= MAX_SEARCH_RESULTS) break;
  }
  return { results };
}
