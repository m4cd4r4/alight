import assert from "node:assert/strict";
import { test } from "node:test";
import { sectionOf, statsTag, trimVisit } from "./stats.ts";

const ORIGIN = "https://piano.example.com";
const ALL = { src: "https://stats.example.com/script.js", host: "https://stats.example.com", id: "abc", domain: "piano.example.com" };

test("the full app never counts visits, even with every setting present", () => {
  assert.equal(statsTag(false, ALL), null);
});

test("the hosted build counts only when all four settings are there", () => {
  for (const key of Object.keys(ALL)) assert.equal(statsTag(true, { ...ALL, [key]: "" }), null, key);
  assert.equal(statsTag(true, {}), null);
});

test("the tag counts one hostname and respects Do Not Track", () => {
  const tag = statsTag(true, ALL);
  assert.equal(tag?.["data-domains"], "piano.example.com");
  assert.equal(tag?.["data-host-url"], "https://stats.example.com");
  assert.equal(tag?.["data-website-id"], "abc");
  assert.equal(tag?.["data-do-not-track"], "true");
});

test("an address is cut down to its section", () => {
  assert.equal(sectionOf(`${ORIGIN}/`, ORIGIN), "/");
  assert.equal(sectionOf(`${ORIGIN}/song/amazing-grace`, ORIGIN), "/song");
  assert.equal(sectionOf(`${ORIGIN}/lessons/3?a=1#b`, ORIGIN), "/lessons");
  assert.equal(sectionOf("/theory/chords", ORIGIN), "/theory");
  assert.equal(sectionOf("", ORIGIN), "");
});

test("another site is cut down to its origin", () => {
  assert.equal(sectionOf("https://search.example.org/find?q=private+words", ORIGIN), "https://search.example.org/");
});

test("a visit keeps no song name in either address, and no page title", () => {
  const sent = trimVisit("event", { url: `${ORIGIN}/song/fur-elise`, referrer: `${ORIGIN}/song/greensleeves`, title: "Für Elise | Alight" }, ORIGIN);
  assert.deepEqual(sent, { url: "/song", referrer: "/song" });
  assert.doesNotMatch(JSON.stringify(sent), /elise|greensleeves/i);
});

test("anything but a page open is dropped", () => {
  assert.equal(trimVisit("event", { url: ORIGIN, name: "click" }, ORIGIN), null);
  assert.equal(trimVisit("identify", { url: ORIGIN }, ORIGIN), null);
  assert.equal(trimVisit("performance", { url: ORIGIN }, ORIGIN), null);
});
