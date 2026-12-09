import assert from "node:assert/strict";
import { test } from "node:test";
import { splitArtistTitle, toOpeningResult } from "./title-chords.ts";

const letItBe = [
  { chord: "N", start: 0, end: 0.02 },
  { chord: "C:maj", start: 0.02, end: 1.7 },
  { chord: "G:maj", start: 1.7, end: 3.3 },
  { chord: "A:min", start: 3.3, end: 5.0 },
  { chord: "F:maj", start: 5.0, end: 6.7 },
];

test("maps ChordMini labels to the opening chord symbols and drops no-chord", () => {
  const r = toOpeningResult("let it be", "The Beatles - Let It Be (Official Audio)", letItBe);
  assert.ok(r.ok);
  assert.deepEqual(r.song.chords, ["C", "G", "Am", "F"]);
  assert.equal(r.song.title, "Let It Be");
  assert.equal(r.song.artist, "The Beatles");
});

test("splitArtistTitle drops repeated segments and keeps a bare title", () => {
  assert.deepEqual(splitArtistTitle("The Beatles - The Beatles - Let It Be (Official Video)"), { artist: "The Beatles", title: "Let It Be" });
  assert.deepEqual(splitArtistTitle("Let It Be"), { artist: "", title: "Let It Be" });
});

test("an empty or all-silence result is an error, not an empty song", () => {
  assert.equal(toOpeningResult("x", "x", []).ok, false);
  assert.equal(toOpeningResult("x", "x", [{ chord: "N", start: 0, end: 5 }]).ok, false);
  assert.equal(toOpeningResult("x", "x", undefined).ok, false);
});

test("keeps every chord of a long analysis, not just the opening", () => {
  const syms = ["C:maj", "G:maj", "A:min", "F:maj"];
  const long = Array.from({ length: 40 }, (_, i) => ({ chord: syms[i % 4], start: i * 2, end: i * 2 + 2 }));
  const r = toOpeningResult("x", "x", long);
  assert.ok(r.ok);
  assert.equal(r.song.chords.length, 40);
  assert.equal(r.timeline.duration, 80);
});

test("a lookup with alternatives carries every version and marks the one in use", () => {
  const alts = [{ id: "b", title: "Cover", channel: "C", duration: 200 }];
  const r = toOpeningResult("let it be", "The Beatles - Let It Be", letItBe, { videoId: "a", alternatives: alts });
  assert.ok(r.ok);
  assert.equal(r.song.versionId, "a");
  assert.deepEqual(r.song.versions?.map((v) => v.id), ["a", "b"]);
});

test("swapping keeps the version list and moves the marker; no alternatives means no picker", () => {
  const versions = [{ id: "a", title: "A", channel: "", duration: 0 }, { id: "b", title: "B", channel: "C", duration: 200 }];
  const swapped = toOpeningResult("x", "B", letItBe, { videoId: "b", versions });
  assert.ok(swapped.ok);
  assert.equal(swapped.song.versionId, "b");
  assert.deepEqual(swapped.song.versions, versions);
  const plain = toOpeningResult("x", "x", letItBe, { videoId: "a", alternatives: [] });
  assert.ok(plain.ok);
  assert.equal(plain.song.versions, undefined);
});
