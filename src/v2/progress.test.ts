import { test } from "node:test";
import assert from "node:assert/strict";
import { LESSONS } from "../lessons/course/content.ts";
import { MAP_LESSONS } from "../lessons/course/map.ts";
import { START, type Place } from "../lessons/course/store.ts";
import { PAGES, theoryPath } from "../theory/content/index.ts";
import { NOTHING_READ, parseRead, SECTION_COUNT, sectionPath, withRead } from "../theory/read.ts";
import { doorProgress, PARTS, resumeTarget, type Stored } from "./progress.ts";

const none: Stored = { places: {}, theory: NOTHING_READ, song: null };
const done = (when: number): Place => ({ ...START, done: true, able: true, when });
const midway = (part: number, when: number): Place => ({ ...START, part, when });
const [L1, L2, L3] = MAP_LESSONS;
const song = { title: "Silent Night", artist: "Franz Gruber", libraryId: "silent-night", position: 4, total: 10, when: 50 };
const theory = withRead(NOTHING_READ, "keyboard.middle-c", { title: "Middle C", when: 60 });

test("a new browser has nothing to resume and no rings", () => {
  assert.equal(resumeTarget(none), null);
  assert.deepEqual(Object.values(doorProgress(none)), [null, null, null]);
});

test("Resume goes to whichever was used last", () => {
  const places = { [L2.id]: midway(3, 40) };
  assert.deepEqual(resumeTarget({ ...none, places }), { kind: "page", to: `/lessons/${L2.id}`, label: `Lesson 2: ${L2.title}` });
  assert.deepEqual(resumeTarget({ ...none, places, song }), { kind: "song", label: "Silent Night" });
  assert.deepEqual(resumeTarget({ places, song, theory }), { kind: "page", to: "/theory/keyboard#middle-c", label: "Theory: Middle C" });
  assert.equal(resumeTarget({ places: { [L2.id]: midway(3, 70) }, song, theory })?.label, `Lesson 2: ${L2.title}`);
});

test("a finished lesson resumes at the next one, a replay at its own place", () => {
  assert.equal(resumeTarget({ ...none, places: { [L1.id]: done(1), [L2.id]: done(2) } })?.label, `Lesson 3: ${L3.title}`);
  assert.equal(resumeTarget({ ...none, places: { [L1.id]: { ...done(9), part: 2 }, [L2.id]: done(2) } })?.label, `Lesson 1: ${L1.title}`);
  const all = Object.fromEntries(MAP_LESSONS.map((l) => [l.id, done(5)]));
  assert.equal(resumeTarget({ ...none, places: all }), null);
});

test("a song stored before times were kept is the oldest, and still resumes alone", () => {
  const old = { title: "Imagine", artist: "John Lennon", libraryId: null };
  assert.equal(resumeTarget({ ...none, song: old })?.kind, "song");
  assert.equal(resumeTarget({ ...none, song: old, places: { [L1.id]: midway(1, 1) } })?.kind, "page");
});

test("the rings: lessons finished and part-way, sections read, the last song", () => {
  const p = doorProgress({ places: { [L1.id]: done(1), [L2.id]: done(2), [L3.id]: midway(3, 3) }, theory, song });
  assert.deepEqual(p["/lessons"], { share: 2.5 / 24, text: "2 of 24 lessons" });
  assert.deepEqual(p["/theory"], { share: 1 / 44, text: "1 of 44 sections" });
  assert.deepEqual(p["/songs"], { share: 0.5, text: "Silent Night" });
  assert.equal(p["/free-play"], undefined);
  assert.equal(doorProgress({ ...none, places: Object.fromEntries(MAP_LESSONS.map((l) => [l.id, done(1)])) })["/lessons"]?.share, 1);
  assert.equal(doorProgress({ ...none, song: { ...song, position: undefined } })["/songs"]?.share, null);
});

test("the counts Home uses match the course and Theory", () => {
  assert.ok(LESSONS.every((l) => l.parts.length === PARTS));
  const sections = PAGES.flatMap((p) => p.sections);
  assert.equal(sections.length, SECTION_COUNT);
  for (const s of sections) assert.equal(sectionPath(s.id), theoryPath(s.id));
});

test("Theory's store: rubbish reads as nothing, a section counts once, a panel keeps the place", () => {
  assert.deepEqual(parseRead(null), NOTHING_READ);
  assert.deepEqual(parseRead("{oops"), NOTHING_READ);
  assert.deepEqual(parseRead(JSON.stringify({ read: ["a.b", "a.b", 3, "<x>"], last: { id: "a.b" } })), { read: ["a.b"], last: null });
  const twice = withRead(theory, "keyboard.middle-c", { title: "Middle C", when: 90 });
  assert.equal(twice.read.length, 1);
  assert.equal(twice.last?.when, 90);
  const panel = withRead(theory, "rhythm.beat", null);
  assert.deepEqual(panel.read, ["keyboard.middle-c", "rhythm.beat"]);
  assert.equal(panel.last?.id, "keyboard.middle-c");
  assert.deepEqual(parseRead(JSON.stringify(theory)), theory);
});
