import { test } from "node:test";
import assert from "node:assert/strict";
import { CLEF_W, MIN_GAP_PX } from "./staff-bars.ts";
import { LINE_GAP } from "./staff.ts";
import {
  guideLabel,
  guidePath,
  hasReturnMark,
  returnChord,
  HIT_H,
  markHit,
  MIN_TOUCH_PX,
  nameHit,
  RETURN_KEY,
  withoutReturnMark,
  withReturnMark,
} from "./guide-links.ts";
import { findPage } from "../theory/content/index.ts";

test("the hand marks open The staff and a chord name opens Chords", () => {
  assert.equal(guidePath({ kind: "staff" }), "/theory/staff");
  assert.equal(guidePath({ kind: "chord", name: "C" }), "/theory/chords");
  assert.equal(findPage("staff")?.title, "The staff");
  assert.equal(findPage("chords")?.title, "Chords");
});

test("every chord name opens the same page whatever the chord", () => {
  for (const name of ["C", "Am", "F#m7", "Bb", "G/B"]) assert.equal(guidePath({ kind: "chord", name }), "/theory/chords");
});

test("labels are plain words and name the chord", () => {
  assert.equal(guideLabel({ kind: "staff" }), "About the staff");
  assert.equal(guideLabel({ kind: "chord", name: "C major" }), "About chords: C major");
  assert.equal(guideLabel({ kind: "chord", name: "" }), "About chords");
});

test("a hand mark's target is at least 24 px on a phone and sits inside the clef zone", () => {
  const phonePx = MIN_GAP_PX.phone / LINE_GAP;
  const h = markHit(28);
  assert.ok(h.width * phonePx >= MIN_TOUCH_PX, `width ${h.width * phonePx}px`);
  assert.ok(h.height * phonePx >= MIN_TOUCH_PX, `height ${h.height * phonePx}px`);
  assert.ok(h.x >= 0 && h.x + h.width <= CLEF_W);
  assert.equal(h.y + h.height / 2, 28);
});

test("a chord name's target is at least 24 px tall, and wide enough on a phone for a short name", () => {
  const phonePx = MIN_GAP_PX.phone / LINE_GAP;
  const h = nameHit("C", 100, 40, 60, 140);
  assert.ok(h.height * phonePx >= MIN_TOUCH_PX);
  assert.ok(h.width * phonePx >= MIN_TOUCH_PX);
  assert.equal(h.x + h.width / 2, 100);
});

test("a chord name's target stays inside its bar", () => {
  const h = nameHit("Cmaj7", 66, 40, 60, 140);
  assert.ok(h.x >= 60 && h.x + h.width <= 140);
  const r = nameHit("Cmaj7", 136, 40, 60, 140);
  assert.ok(r.x >= 60 && r.x + r.width <= 140);
});

test("two names on one bar share the gap between them without overlapping", () => {
  const a = nameHit("Am", 80, 40, 60, 200, undefined, 110);
  const b = nameHit("F", 110, 40, 60, 200, 80, undefined);
  assert.ok(a.x + a.width <= b.x + 1e-9, "no overlap");
  assert.ok(a.width > 0 && b.width > 0);
  assert.equal(HIT_H, 28);
});

test("the return mark is added, read and removed without losing other state", () => {
  assert.equal(hasReturnMark(null), false);
  assert.equal(hasReturnMark({}), false);
  assert.equal(hasReturnMark("x"), false);
  const marked = withReturnMark({ usr: 1 });
  assert.equal(hasReturnMark(marked), true);
  assert.equal(marked.usr, 1);
  assert.deepEqual(withoutReturnMark(marked), { usr: 1 });
  assert.equal(withoutReturnMark(withReturnMark(null)), null);
  // The mark carries the chord to come back to, so a song opened from a link resumes too.
  assert.equal(returnChord(withReturnMark(null, 3)), 3);
  assert.equal(returnChord(withReturnMark({ usr: 1 }, 0)), 0);
  assert.equal(hasReturnMark(withReturnMark(null, 0)), true);
  assert.equal(returnChord(withReturnMark(null)), null);
  assert.equal(returnChord(withReturnMark(null, -1)), null);
  assert.equal(returnChord(withReturnMark(null, 1.5)), null);
  assert.equal(returnChord(null), null);
  assert.deepEqual(withoutReturnMark(withReturnMark({ usr: 1 }, 4)), { usr: 1 });
  assert.equal(withoutReturnMark(null), null);
  assert.equal(RETURN_KEY in (withoutReturnMark(marked) ?? {}), false);
});

test("marking an empty or odd history state still gives a plain object", () => {
  assert.deepEqual(withReturnMark(undefined), { [RETURN_KEY]: true });
  assert.deepEqual(withReturnMark([1, 2]), { [RETURN_KEY]: true });
});
