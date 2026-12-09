import assert from "node:assert/strict";
import { test } from "node:test";
import { parseReply } from "./helper-reply.mjs";

test("splits the body from the trailing curl status line", () => {
  assert.deepEqual(parseReply('{"chords":[]}\n200'), { status: 200, body: '{"chords":[]}' });
});

test("a rate-limit reply keeps its 429 and error body", () => {
  const r = parseReply('{"error":"Rate limit exceeded"}\n429');
  assert.equal(r.status, 429);
  assert.match(r.body, /Rate limit/);
});

test("a reply with no status line (curl failed) reads as status 0", () => {
  assert.equal(parseReply("").status, 0);
  assert.equal(parseReply("not json at all").status, 0);
});
