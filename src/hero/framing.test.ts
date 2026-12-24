import { test } from "node:test";
import assert from "node:assert/strict";
import { easeWelcome, framing, keyOutline, project } from "./framing.ts";
import { heroKeys, NARROW_RANGE, whiteCount, WIDE_RANGE, type HeroRange } from "./keys.ts";

// Band shapes seen on screen: wide bands, and the phone's one-octave band.
const BANDS: [HeroRange, number][] = [
  [WIDE_RANGE, 3.19], [WIDE_RANGE, 2.65], [WIDE_RANGE, 2.2], [NARROW_RANGE, 1.63], [NARROW_RANGE, 1.4],
];
const extent = (range: HeroRange, aspect: number, welcome: number) => {
  const span = whiteCount(range);
  const f = framing(aspect, span, welcome);
  const pts = heroKeys(range).flatMap((k) => keyOutline(k, span, f, aspect));
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
};

test("the keys fill the width and stay in the band, at rest and tipped", () => {
  for (const [range, aspect] of BANDS) {
    for (const w of [0, 0.5, 1]) {
      const e = extent(range, aspect, w);
      const at = `${aspect} at ${w}: ${JSON.stringify(e)}`;
      assert.ok(e.left > -0.015 && e.left < 0.03, at);
      assert.ok(e.right < 1.015 && e.right > 0.97, at);
      assert.ok(e.bottom < 1, at);
    }
  }
});

test("tipped keys show more of their length and stay clear of the headline", () => {
  for (const [range, aspect] of BANDS) {
    const rest = extent(range, aspect, 0);
    const tipped = extent(range, aspect, 1);
    assert.ok(tipped.bottom - tipped.top > 1.3 * (rest.bottom - rest.top), `${aspect}`);
    assert.ok(tipped.top > 0.36, `${aspect}: top at ${tipped.top}`);
  }
});

test("the camera never gets near a top-down view", () => {
  const f = framing(3, 15, 1);
  assert.ok(Math.atan2(f.y, f.z) < Math.PI / 6);
});

test("the middle of the keyboard is in the middle of the band", () => {
  const f = framing(3, 15, 0);
  assert.equal(project([0, 0, 0], f, 3)[0], 0.5);
  assert.ok(Math.abs(project([0, f.lookY, 0], f, 3)[1] - 0.5) < 1e-9, "the point looked at is at half height");
});

test("the ease runs from 0 to 1 without going back", () => {
  assert.equal(easeWelcome(-1), 0);
  assert.equal(easeWelcome(2), 1);
  for (let t = 0; t < 1; t += 0.05) assert.ok(easeWelcome(t + 0.05) >= easeWelcome(t));
});
