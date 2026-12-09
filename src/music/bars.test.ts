import test from "node:test";
import assert from "node:assert/strict";
import { timelineFromBars, type BarChart } from "./bars.ts";
import { amazingGrace, AMAZING_GRACE_CHART } from "../data/amazing-grace.ts";
import { chordIndexAt } from "./timeline.ts";
import { partAt } from "./form.ts";

const chart: BarChart = {
  beatsPerBar: 3,
  bpm: 60,
  pickupBeats: 1,
  pickupChord: "G",
  bars: [[{ symbol: "G", beat: 1 }], [{ symbol: "C", beat: 1 }, { symbol: "D", beat: 2 }]],
  lineStarts: [[0, 1], [1, 3]],
  stanzas: [["one a", "one b"], ["two a", "two b"]],
};

test("each verse is its pick-up plus its bars, the last bar giving way to the next pick-up", () => {
  const { timeline, parts } = timelineFromBars(chart);
  // Verse = 6 beats (1 pick-up + 2 bars of 3 - 1); the final verse keeps its last beat: 13 s at 60 BPM.
  assert.equal(timeline.duration, 13);
  assert.deepEqual(
    timeline.chords.map((c) => [c.symbol, c.start, c.end]),
    [["G", 0, 4], ["C", 4, 5], ["D", 5, 6], ["G", 6, 10], ["C", 10, 11], ["D", 11, 13]],
  );
  assert.deepEqual(parts.map((p) => [p.start, p.length, p.n, p.of]), [[0, 3, 1, 2], [3, 3, 2, 2]]);
});

test("chords merge within a verse but never across verses", () => {
  const { timeline } = timelineFromBars(chart);
  assert.deepEqual(timeline.chords.map((c) => c.symbol), ["G", "C", "D", "G", "C", "D"]);
  assert.deepEqual(timeline.chords.map((c) => c.start), [0, 4, 5, 6, 10, 11]);
  assert.equal(timeline.chords[2].end, 6, "verse 1's last chord ends where verse 2's pick-up starts");
  assert.equal(timeline.chords[5].end, 13);
});

test("lyric lines land on their bar and beat in every verse", () => {
  const { timeline } = timelineFromBars(chart);
  assert.deepEqual(timeline.lyrics, [
    { time: 0, text: "one a" },
    { time: 3, text: "one b" },
    { time: 6, text: "two a" },
    { time: 9, text: "two b" },
  ]);
  assert.equal(timeline.beats?.timeSignature, "3/4");
  assert.equal(timeline.beats?.times[0], 1, "the beat grid starts on the first downbeat");
});

test("Amazing Grace plays all six verses in 3/4", () => {
  const { timeline, parts } = amazingGrace;
  assert.equal(AMAZING_GRACE_CHART.stanzas.length, 6);
  for (const s of AMAZING_GRACE_CHART.stanzas) assert.equal(s.length, 4);
  assert.equal(parts.length, 6);
  // 6 verses x 42 beats + the final held beat, at 80 BPM.
  assert.equal(timeline.duration, ((6 * 42 + 1) * 60) / 80);
  assert.equal(timeline.lyrics.length, 24);
  assert.equal(timeline.beats?.timeSignature, "3/4");
  // The verse label follows the clock: three minutes in is the last verse.
  const i = chordIndexAt(timeline.chords, 180);
  assert.equal(partAt(parts, i)?.n, 6);
  assert.equal(partAt(parts, chordIndexAt(timeline.chords, 40))?.n, 2);
});
