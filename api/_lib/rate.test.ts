import assert from "node:assert/strict";
import { test } from "node:test";
import { createLimiter } from "./rate.ts";

test("a limiter allows max hits per key, then reports limited until the window passes", () => {
  let t = 1_000;
  const lim = createLimiter(3, 100, () => t);
  for (let i = 0; i < 3; i++) {
    assert.equal(lim.limited("a"), false, `hit ${i}`);
    lim.hit("a");
  }
  assert.equal(lim.limited("a"), true);
  assert.equal(lim.limited("b"), false, "other keys are unaffected");
  t += 99;
  assert.equal(lim.limited("a"), true, "still inside the window");
  t += 1;
  assert.equal(lim.limited("a"), false, "window passed");
});

test("the key map never grows past its cap, even while every key is live", () => {
  let t = 0;
  const lim = createLimiter(3, 60_000, () => t, 100);
  for (let i = 0; i < 3; i++) lim.hit("ip-0");
  assert.equal(lim.limited("ip-0"), true);
  for (let i = 1; i < 1_000; i++) {
    t += 1;
    lim.hit(`ip-${i}`);
  }
  // Every key is still inside its window, so only the cap can have dropped ip-0.
  assert.equal(lim.limited("ip-0"), false, "oldest key evicted");
  lim.hit("ip-999");
  lim.hit("ip-999");
  assert.equal(lim.limited("ip-999"), true, "newest key still counted");
});

test("limited() records nothing", () => {
  const lim = createLimiter(1, 1_000, () => 0);
  for (let i = 0; i < 10; i++) assert.equal(lim.limited("a"), false);
  lim.hit("a");
  assert.equal(lim.limited("a"), true);
});
