import { test } from "node:test";
import assert from "node:assert/strict";
import { MOVE_PX, notePlayed, onNotePlayed, watchForReturn } from "./quiet.ts";

const move = (x: number, y: number, onKeys = false) => ({ type: "move", x, y, onKeys }) as const;

test("a played note reaches every listener until it leaves", () => {
  let n = 0;
  const off = onNotePlayed(() => n++);
  notePlayed();
  off();
  notePlayed();
  assert.equal(n, 1);
});

test("a shaking mouse does not bring the logo back, a real move does", () => {
  const back = watchForReturn();
  assert.deepEqual([back(move(100, 100)), back(move(103, 101)), back(move(99, 98))], [false, false, false]);
  assert.equal(back(move(100 + MOVE_PX, 100)), true);
});

test("moving and pressing over the keys is playing", () => {
  const back = watchForReturn();
  assert.deepEqual([back(move(10, 500, true)), back(move(400, 500, true)), back({ type: "down", onKeys: true })], [false, false, false]);
  // Leaving the keys starts the measure again.
  assert.equal(back(move(400, 480)), false);
  assert.equal(back(move(400, 440)), true);
});

test("a touch off the keys brings it back at once", () => {
  assert.equal(watchForReturn()({ type: "down", onKeys: false }), true);
});

test("Tab brings it back; a computer key that plays a note does not", () => {
  const back = watchForReturn();
  assert.equal(back({ type: "key", key: "q" }), false);
  assert.equal(back({ type: "key", key: "Tab" }), true);
});
