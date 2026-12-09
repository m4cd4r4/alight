import { test } from "node:test";
import assert from "node:assert/strict";
import { UNITS } from "../data/lessons.ts";
import { INDEX_HEADING, PAGES, findPage, findSection, nextPage, slugOf, theoryPath } from "./content/index.ts";
import { LESSON_THEORY, lessonTheoryPath } from "./links.ts";
import { PAGE_IDS } from "./types.ts";

const allSections = PAGES.flatMap((p) => p.sections.map((s) => ({ page: p, section: s })));

/** Every string a reader can see on a page. */
function strings(): string[] {
  const out: string[] = [INDEX_HEADING];
  for (const p of PAGES) {
    out.push(p.title, p.line);
    for (const s of p.sections) {
      out.push(s.heading, ...s.text, s.alt);
      if (s.tryIt) out.push(s.tryIt);
      if (s.more) out.push(s.more);
    }
  }
  return out;
}

test("the five pages, in reading order", () => {
  assert.deepEqual(
    PAGES.map((p) => p.id),
    [...PAGE_IDS],
  );
  assert.deepEqual(
    PAGES.map((p) => p.title),
    ["The keyboard", "The staff", "Notes and rhythm", "Chords", "Finger numbers"],
  );
});

test("43 sections across the five pages", () => {
  assert.equal(allSections.length, 43);
});

test("section ids are unique and of the form <page>.<section>", () => {
  const seen = new Set<string>();
  for (const { page, section } of allSections) {
    assert.match(section.id, /^[a-z]+\.[a-z]+(-[a-z]+)*$/, section.id);
    assert.ok(section.id.startsWith(`${page.id}.`), `${section.id} is not on page ${page.id}`);
    assert.ok(!seen.has(section.id), `duplicate id ${section.id}`);
    seen.add(section.id);
    assert.equal(section.picture, `${section.id}.pic`);
  }
});

test("every section has a heading, text and alt text", () => {
  for (const { section } of allSections) {
    assert.ok(section.heading.trim(), `${section.id}: heading`);
    assert.ok(section.text.length >= 1, `${section.id}: text`);
    for (const line of section.text) assert.ok(line.trim(), `${section.id}: empty line`);
    assert.ok(section.alt.trim(), `${section.id}: alt`);
  }
});

test("no page text holds an em dash, an en dash or an ellipsis", () => {
  for (const s of strings()) {
    assert.ok(!/[—–…]|\.\.\./.test(s), `banned character in: ${s}`);
  }
});

test("lookups", () => {
  assert.equal(findPage("chords")?.title, "Chords");
  assert.equal(findPage("nope"), undefined);
  assert.equal(findSection("keyboard.middle-c")?.heading, "Middle C");
  assert.equal(findSection("keyboard.nope"), undefined);
  assert.equal(slugOf("keyboard.middle-c"), "middle-c");
  assert.equal(nextPage("keyboard")?.id, "staff");
  assert.equal(nextPage("fingers"), undefined);
  assert.equal(theoryPath(), "/theory");
  assert.equal(theoryPath("keyboard"), "/theory/keyboard");
  assert.equal(theoryPath("keyboard.middle-c"), "/theory/keyboard#middle-c");
});

test("the lesson map covers every lesson and every target is a real section", () => {
  assert.deepEqual(Object.keys(LESSON_THEORY).sort(), UNITS.map((u) => u.id).sort());
  for (const [lesson, target] of Object.entries(LESSON_THEORY)) {
    if (target === undefined) continue;
    assert.ok(findSection(target), `${lesson} -> ${target} is not a section`);
  }
});

test("lesson book icon paths", () => {
  assert.equal(lessonTheoryPath("meet-your-hands"), "/theory/fingers#numbers");
  assert.equal(lessonTheoryPath("three-magic-notes"), "/theory/keyboard#names");
  assert.equal(lessonTheoryPath("the-whole-hand"), "/theory/fingers#right-hand");
  assert.equal(lessonTheoryPath("reading-the-map"), "/theory/staff#lines");
  assert.equal(lessonTheoryPath("left-hand-wakes-up"), "/theory/fingers#left-hand");
  assert.equal(lessonTheoryPath("g-is-for-go"), "/theory/fingers#moving");
  assert.equal(lessonTheoryPath("playing-together"), "/theory");
  assert.equal(lessonTheoryPath("unknown"), "/theory");
});
