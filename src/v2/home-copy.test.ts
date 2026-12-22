import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HOME_COPY } from "./home-copy.ts";

// The hosted copy must offer its source (AGPL-3.0 section 13): Home carries a
// "Source code" link to the public repository.

test("the source link copy points at the public repository", () => {
  assert.equal(HOME_COPY.sourceCode, "Source code");
  assert.equal(HOME_COPY.sourceUrl, "https://github.com/m4cd4r4/alight");
});

test("Home renders the source link in a new tab with rel noopener noreferrer", () => {
  const src = readFileSync(new URL("./Doors.tsx", import.meta.url), "utf8");
  const tag = src.match(/<a className="v2-source-link"[^>]*>/);
  assert.ok(tag, "Doors.tsx has the v2-source-link anchor");
  assert.match(tag[0], /href=\{HOME_COPY\.sourceUrl\}/);
  assert.match(tag[0], /target="_blank"/);
  assert.match(tag[0], /rel="noopener noreferrer"/);
});
