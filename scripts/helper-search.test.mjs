import assert from "node:assert/strict";
import { test } from "node:test";
import { parseFlatSearch, rankCandidates } from "./helper-search.mjs";

const v = (id, title, duration = 240) => ({ id, title, channel: "c", duration });

test("a cover or live version drops below the original", () => {
  const ranked = rankCandidates("let it be beatles", [
    v("a", "Let It Be (Cover) - Someone"),
    v("b", "The Beatles - Let It Be (Live at Abbey Road)"),
    v("c", "The Beatles - Let It Be"),
  ]);
  assert.deepEqual(ranked.map((x) => x.id), ["c", "a", "b"]);
});

test("a junk word the query asked for is not penalised", () => {
  const ranked = rankCandidates("let it be live", [v("a", "Let It Be (Live)"), v("b", "Let It Be")]);
  assert.equal(ranked[0].id, "a");
});

test("implausible durations rank last but are kept; duplicates collapse", () => {
  const ranked = rankCandidates("x", [v("a", "x 10 hour loop", 36000), v("b", "x"), v("b", "x")]);
  assert.deepEqual(ranked.map((x) => x.id), ["b", "a"]);
});

test("parseFlatSearch reads JSON lines and skips bad ones", () => {
  const out = parseFlatSearch('{"id":"a","title":"T","channel":"C","duration":200.4}\nnot json\n{"id":"b"}\n');
  assert.deepEqual(out, [{ id: "a", title: "T", channel: "C", duration: 200 }]);
});
