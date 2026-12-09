// Ranking for the helper's YouTube search: the top hit is often a cover, a live
// version or a tutorial, none of which give the record's opening chords. Good
// matches go first; junk is kept (last) so a rare cover-only song still works.

const JUNK = /\b(covers?|live|karaoke|tutorial|lesson|how to play|reaction|remix|instrumental|slowed|reverb|sped up|nightcore|8d)\b/i;
const MIN_SECONDS = 60;
const MAX_SECONDS = 900;

function isGood(query, v) {
  if (v.duration && (v.duration < MIN_SECONDS || v.duration > MAX_SECONDS)) return false;
  const q = query.toLowerCase();
  const junk = v.title.match(JUNK);
  // "let it be live" asked for it: only flag junk words the query did not use.
  return !junk || q.includes(junk[1].toLowerCase());
}

/** Stable-partition candidates: good matches first, then the rest. */
export function rankCandidates(query, list) {
  const seen = new Set();
  const unique = list.filter((v) => v && v.id && v.title && !seen.has(v.id) && seen.add(v.id));
  return [...unique.filter((v) => isGood(query, v)), ...unique.filter((v) => !isGood(query, v))];
}

/** One JSON object per line from `yt-dlp --flat-playlist --dump-json`. */
export function parseFlatSearch(stdout) {
  const out = [];
  for (const line of String(stdout).split("\n")) {
    if (!line.trim()) continue;
    try {
      const v = JSON.parse(line);
      out.push({ id: v.id, title: v.title, channel: v.channel || v.uploader || "", duration: Math.round(v.duration || 0) });
    } catch {
      /* skip a malformed line */
    }
  }
  return out.filter((v) => v.id && v.title);
}
