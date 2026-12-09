// Run with: npm test. Keeps the recorded public-domain basis and the shipped
// lyric data in step: a song whose lyric has no confirmed source cannot carry
// lyric text.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PD_LIBRARY } from "./pd-library.ts";
import { PD_LYRICS } from "./pd-lyrics.ts";
import { LIBRARY_SOURCES } from "./library-sources.ts";
import { renderSourcesMarkdown } from "./library-sources-md.ts";

// Amazing Grace is added in library.ts (it needs the JSON fixture, which node --test cannot import).
const ALL_IDS = ["amazing-grace", ...PD_LIBRARY.map((e) => e.id)];

test("every library song has exactly one source record", () => {
  const ids = LIBRARY_SOURCES.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate id in LIBRARY_SOURCES");
  assert.deepEqual([...ids].sort(), [...ALL_IDS].sort(), "LIBRARY_SOURCES and the library list different songs");
});

test("every source record names its basis, music source and (when a lyric ships) lyric source", () => {
  for (const r of LIBRARY_SOURCES) {
    assert.ok(r.basis.trim().length > 0, `${r.id}: empty basis`);
    assert.match(r.musicUrl, /^https:\/\//, `${r.id}: music source must be an https URL`);
    if (r.lyricsUrl) {
      assert.match(r.lyricsUrl, /^https:\/\//, `${r.id}: lyric source must be an https URL`);
      assert.ok(r.words, `${r.id}: a shipped lyric needs its author recorded`);
    } else {
      assert.ok(r.why && r.why.trim().length > 0, `${r.id}: a chords-only song must say why`);
    }
  }
});

test("a chords-only song carries no lyric text, and a song with lyric text has a recorded lyric source", () => {
  for (const entry of PD_LIBRARY) {
    const rec = LIBRARY_SOURCES.find((r) => r.id === entry.id);
    assert.ok(rec, `${entry.id}: no source record`);
    const hasLyric = !!entry.song.lyricLines && entry.song.lyricLines.length > 0;
    if (rec.lyricsUrl) {
      assert.ok(hasLyric, `${entry.id}: marked lyrics-ship but carries no lyric text`);
    } else {
      assert.equal(entry.song.lyricLines, undefined, `${entry.id}: marked chords-only but carries lyric text`);
      assert.equal(PD_LYRICS[entry.id], undefined, `${entry.id}: marked chords-only but has an entry in PD_LYRICS`);
    }
  }
});

test("PD_LYRICS has no orphan keys", () => {
  const ids = new Set(PD_LIBRARY.map((e) => e.id));
  for (const key of Object.keys(PD_LYRICS)) assert.ok(ids.has(key), `PD_LYRICS key ${key} is not a library song`);
});

test("docs/library/SOURCES.md matches the data (run: npm run library:sources)", () => {
  const onDisk = readFileSync(new URL("../../docs/library/SOURCES.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  assert.equal(onDisk, renderSourcesMarkdown());
});
