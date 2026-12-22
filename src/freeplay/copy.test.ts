import { test } from "node:test";
import assert from "node:assert/strict";
import { FREE_PLAY_COPY } from "./copy.ts";

const strings = Object.values(FREE_PLAY_COPY);

test("no Free play string mentions the microphone (it is not promised until tested on a real piano)", () => {
  for (const s of strings) assert.doesNotMatch(s, /\b(mic|microphone|listen|listens|listening)\b/i, s);
});

test("no Free play string has an em dash or an en dash", () => {
  for (const s of strings) assert.doesNotMatch(s, /[–—]/, s);
});

test("every Free play string is a short plain sentence or label", () => {
  for (const s of strings) {
    assert.ok(s.length > 0 && s.length <= 80, `${s} is ${s.length} characters`);
  }
});
