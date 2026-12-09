import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { cacheKey, isCacheable, loadCache, saveCache } from "./helper-cache.mjs";

test("cacheKey ignores case and extra whitespace", () => {
  assert.equal(cacheKey("  Let it   BE "), "let it be");
});

test("save then load round-trips and a missing or corrupt file is an empty cache", async () => {
  const dir = await mkdtemp(join(tmpdir(), "alight-cache-test-"));
  try {
    const file = join(dir, "sub", "cache.json");
    assert.equal((await loadCache(file)).size, 0);
    const m = new Map([["let it be", { title: "Let It Be", chords: [{ chord: "C:maj", start: 0, end: 2 }] }]]);
    await saveCache(file, m);
    assert.deepEqual([...(await loadCache(file))], [...m]);
    await writeFile(file, "{not json");
    assert.equal((await loadCache(file)).size, 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("the oldest entries drop past the cap", async () => {
  const dir = await mkdtemp(join(tmpdir(), "alight-cache-test-"));
  try {
    const file = join(dir, "cache.json");
    const m = new Map(Array.from({ length: 510 }, (_, i) => [`q${i}`, { title: "t", chords: [1] }]));
    await saveCache(file, m);
    const back = await loadCache(file);
    assert.equal(back.size, 500);
    assert.ok(!back.has("q0") && back.has("q509"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("only a title with chords is cacheable", () => {
  assert.equal(isCacheable({ title: "x", chords: [{}] }), true);
  assert.equal(isCacheable({ title: "x", chords: [] }), false);
  assert.equal(isCacheable(null), false);
});
