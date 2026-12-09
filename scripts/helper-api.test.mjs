import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_SEARCH_QUERY, MAX_SEARCH_RESULTS, MAX_UPLOAD_BYTES,
  cleanArtist, okHost, parseAnalyzeBody, parseSearchQuery, safeExt, searchReply, shapeAnalysis, videoIdFromUrl,
} from "./helper-api.mjs";

test("video ids come out of every YouTube URL shape, and nothing else", () => {
  const id = "dQw4w9WgXcQ";
  assert.equal(videoIdFromUrl(`https://www.youtube.com/watch?v=${id}&t=5`), id);
  assert.equal(videoIdFromUrl(`https://youtu.be/${id}?si=x`), id);
  assert.equal(videoIdFromUrl(`https://music.youtube.com/watch?v=${id}`), id);
  assert.equal(videoIdFromUrl(`https://www.youtube.com/shorts/${id}`), id);
  assert.equal(videoIdFromUrl(`https://youtube.com/embed/${id}`), id);
  assert.equal(videoIdFromUrl("https://example.com/watch?v=dQw4w9WgXcQ"), null);
  assert.equal(videoIdFromUrl("https://evil.com/?u=youtube.com&v=dQw4w9WgXcQ"), null);
  assert.equal(videoIdFromUrl("file:///etc/passwd"), null);
  assert.equal(videoIdFromUrl("--exec rm"), null);
  assert.equal(videoIdFromUrl("https://www.youtube.com/watch?v=short"), null);
});

test("a YouTube body parses to a video id; junk is a 400", () => {
  const ok = parseAnalyzeBody(JSON.stringify({ youtubeUrl: " https://youtu.be/dQw4w9WgXcQ " }));
  assert.deepEqual(ok, { ok: true, kind: "youtube", videoId: "dQw4w9WgXcQ" });
  for (const raw of ["not json", "null", "{}", JSON.stringify({ youtubeUrl: "https://example.com/x" })]) {
    const r = parseAnalyzeBody(raw);
    assert.equal(r.ok, false, raw);
    assert.equal(r.status, 400);
    assert.equal(r.code, "bad_request");
  }
});

test("an upload body decodes base64 and keeps only a safe extension", () => {
  const audio = Buffer.from("hello audio");
  const r = parseAnalyzeBody(JSON.stringify({ audioBase64: audio.toString("base64"), ext: "M4A", title: " Song ", artist: "" }));
  assert.equal(r.ok, true);
  assert.equal(r.kind, "upload");
  assert.deepEqual(r.audio, audio);
  assert.equal(r.ext, "m4a");
  assert.equal(r.title, "Song");
  assert.equal(r.artist, "");
  assert.equal(safeExt("../../x"), "mp3");
  assert.equal(safeExt(undefined), "mp3");
  assert.equal(safeExt("wav"), "wav");
});

test("an oversize upload is a 413 before it is decoded", () => {
  const huge = "A".repeat(Math.ceil((MAX_UPLOAD_BYTES * 4) / 3) + 8);
  const r = parseAnalyzeBody(JSON.stringify({ audioBase64: huge }));
  assert.equal(r.ok, false);
  assert.equal(r.status, 413);
  assert.equal(r.code, "too_large");
});

test("an upload that decodes to nothing is rejected", () => {
  const r = parseAnalyzeBody(JSON.stringify({ audioBase64: "!!!!" }));
  assert.equal(r.ok, false);
  assert.equal(r.status, 400);
});

test("the analysis reply has the shape fromChordMini reads", () => {
  const chords = [{ start: 0, end: 2, chord: "C:maj", confidence: 1 }, { start: 2, end: 5.5, chord: "G:maj", confidence: 1 }];
  const r = shapeAnalysis({ chords, title: "T", artist: "A" });
  assert.deepEqual(r.chords.chords, chords);
  assert.equal(r.chords.duration, 5.5);
  assert.equal(r.beats, null);
  assert.equal(r.lyrics, null);
  assert.deepEqual(r.meta, { title: "T", artist: "A", duration: 5.5 });
  assert.equal(shapeAnalysis({ chords: [], duration: 12 }).chords.duration, 12);
});

test("auto-generated Topic channels lose their suffix", () => {
  assert.equal(cleanArtist("The Beatles - Topic"), "The Beatles");
  assert.equal(cleanArtist("Adele"), "Adele");
  assert.equal(cleanArtist(undefined), "");
});

test("search query: required, trimmed, capped", () => {
  assert.deepEqual(parseSearchQuery("/api/youtube-search?q=let%20it%20be%20"), { ok: true, q: "let it be" });
  assert.equal(parseSearchQuery("/api/youtube-search").status, 400);
  assert.equal(parseSearchQuery("/api/youtube-search?q=%20").status, 400);
  assert.equal(parseSearchQuery(`/api/youtube-search?q=${"a".repeat(MAX_SEARCH_QUERY + 1)}`).status, 400);
  assert.equal(parseSearchQuery(`/api/youtube-search?q=${"a".repeat(MAX_SEARCH_QUERY)}`).ok, true);
});

test("search results map to { id, title, channel, thumbnail }, deduped and capped", () => {
  const list = [
    { id: "aaaaaaaaaaa", title: "One", channel: "Ch", duration: 100 },
    { id: "aaaaaaaaaaa", title: "One again", channel: "Ch", duration: 100 },
    { id: "bad", title: "Bad id", channel: "", duration: 1 },
    { id: "bbbbbbbbbbb", title: "", channel: "", duration: 1 },
    ...Array.from({ length: 20 }, (_, i) => ({ id: `c${String(i).padStart(10, "0")}`, title: `T${i}`, channel: "", duration: 1 })),
  ];
  const { results } = searchReply(list);
  assert.deepEqual(results[0], { id: "aaaaaaaaaaa", title: "One", channel: "Ch", thumbnail: "https://i.ytimg.com/vi/aaaaaaaaaaa/mqdefault.jpg" });
  assert.equal(results.length, MAX_SEARCH_RESULTS);
  assert.ok(results.every((r) => r.id !== "bad" && r.id !== "bbbbbbbbbbb"));
  assert.deepEqual(searchReply([]), { results: [] });
});

test("only this machine's host names are accepted", () => {
  assert.equal(okHost("localhost:5173"), true);
  assert.equal(okHost("127.0.0.1:8474"), true);
  assert.equal(okHost("evil.example:8474"), false);
  assert.equal(okHost("localhost.evil.com"), false);
});
