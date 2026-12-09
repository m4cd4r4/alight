import { test } from "node:test";
import assert from "node:assert/strict";
import { BADGE_R, FINGER_LEN, FINGER_W, PALM_H, PALM_W, THUMB_LEN, THUMB_TURN, THUMB_W, handGeometry, handSize } from "./hands-model.ts";

test("palm 120 x 110, fingers 26 wide at the lengths of PAGES.md, thumb 30 x 70 turned 40 degrees", () => {
  const g = handGeometry("right");
  assert.equal(g.palm.w, 120);
  assert.equal(g.palm.h, 110);
  assert.equal(g.palm.r, 36);
  assert.deepEqual(g.fingers.map((f) => f.n), [2, 3, 4, 5]);
  assert.deepEqual(g.fingers.map((f) => -f.y), [92, 104, 94, 72]);
  assert.ok(g.fingers.every((f) => f.w === FINGER_W && f.w === 26));
  assert.equal(g.thumb.w, THUMB_W);
  assert.equal(g.thumb.len, THUMB_LEN);
  assert.equal(Math.abs(g.thumb.angle), THUMB_TURN);
  assert.deepEqual(FINGER_LEN, { 2: 92, 3: 104, 4: 94, 5: 72 });
  assert.equal(PALM_W, 120);
  assert.equal(PALM_H, 110);
});

test("fingers are evenly spaced across the palm", () => {
  const g = handGeometry("right");
  const gaps = g.fingers.slice(1).map((f, i) => f.x - (g.fingers[i].x + FINGER_W));
  assert.ok(gaps.every((d) => Math.abs(d - gaps[0]) < 1e-9));
  assert.equal(g.fingers[0].x, 0);
  assert.equal(g.fingers[3].x + FINGER_W, PALM_W);
});

test("the right hand has its thumb on the left, the left hand on the right, and they mirror", () => {
  const r = handGeometry("right");
  const l = handGeometry("left");
  assert.ok(r.badges[1].x < r.fingers[0].x, "right thumb is left of the pointer");
  assert.ok(l.badges[1].x > l.fingers[0].x + FINGER_W, "left thumb is right of the pointer");
  for (const n of [1, 2, 3, 4, 5]) {
    assert.ok(Math.abs(r.badges[n].x - (PALM_W - l.badges[n].x)) < 1e-9, `finger ${n} mirrors`);
    assert.ok(Math.abs(r.badges[n].y - l.badges[n].y) < 1e-9);
  }
  // The two thumbs point towards each other: right thumb leans left, left thumb leans right.
  assert.ok(r.thumb.angle < 0 && l.thumb.angle > 0);
});

test("the pinky is on the outside of each hand and the pointer next to the thumb", () => {
  const r = handGeometry("right");
  assert.ok(r.badges[5].x > r.badges[4].x && r.badges[4].x > r.badges[3].x && r.badges[3].x > r.badges[2].x && r.badges[2].x > r.badges[1].x);
  const l = handGeometry("left");
  assert.ok(l.badges[5].x < l.badges[4].x && l.badges[4].x < l.badges[3].x && l.badges[3].x < l.badges[2].x && l.badges[2].x < l.badges[1].x);
});

test("badges (radius 15) sit on the fingertips without overlapping", () => {
  for (const hand of ["right", "left"] as const) {
    const g = handGeometry(hand);
    assert.equal(BADGE_R, 15);
    const pts = [1, 2, 3, 4, 5].map((n) => g.badges[n]);
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
        assert.ok(d >= 2 * BADGE_R - 0.01, `${hand}: badges ${i + 1} and ${j + 1} are ${d.toFixed(1)} apart`);
      }
    }
    // Each finger badge's top is the fingertip.
    for (const f of g.fingers) assert.equal(g.badges[f.n].y - BADGE_R, f.y);
  }
});

test("the hand's box holds every badge, with room for the stroke", () => {
  for (const hand of ["right", "left"] as const) {
    const g = handGeometry(hand);
    for (const n of [1, 2, 3, 4, 5]) {
      const b = g.badges[n];
      assert.ok(b.x - BADGE_R >= g.bbox.x0 - 1e-9 && b.x + BADGE_R <= g.bbox.x1 + 1e-9, `${hand} ${n} inside x`);
      assert.ok(b.y - BADGE_R >= g.bbox.y0 && b.y + BADGE_R <= g.bbox.y1, `${hand} ${n} inside y`);
    }
  }
  const s = handSize("right");
  assert.ok(s.w < 240 && s.h > 200);
});
