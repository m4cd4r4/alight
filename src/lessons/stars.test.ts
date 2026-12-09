import assert from "node:assert/strict";
import { test } from "node:test";
import { type Step, UNITS, unitById } from "../data/lessons.ts";
import { totalStars, unitStars } from "./progress.ts";
import { doneSummary, earnsStar, earnsUnlitStar, maxStars } from "./stars.ts";

const note: Step = { id: "n", kind: "note", note: "C4", finger: 1, prompt: "" };
const sequence: Step = { id: "s", kind: "sequence", notes: [{ note: "C4", finger: 1 }], prompt: "" };
const explore: Step = { id: "e", kind: "explore", need: 2, prompt: "" };
const say: Step = { id: "y", kind: "say", prompt: "" };

test("a played step earns its star only without a miss; free play always; a text step never", () => {
  assert.equal(earnsStar(note, true), true);
  assert.equal(earnsStar(note, false), false);
  assert.equal(earnsStar(sequence, true), true);
  assert.equal(earnsStar(sequence, false), false);
  assert.equal(earnsStar(explore, true), true);
  assert.equal(earnsStar(explore, false), true);
  assert.equal(earnsStar(say, true), false);
  assert.equal(earnsStar(say, false), false);
});

test("the unlit replay earns its star only when the light never came back", () => {
  assert.equal(earnsUnlitStar(false), true);
  assert.equal(earnsUnlitStar(true), false);
});

test("a unit has one star per playing step plus two for its song", () => {
  for (const unit of UNITS) {
    const playing = unit.steps.filter((s) => s.kind !== "say").length;
    assert.equal(maxStars(unit), playing + (unit.reward ? 2 : 0), unit.id);
  }
  // Meet Your Hands: 9 steps, 2 of them text, no song, so no unlit replay.
  assert.equal(maxStars(unitById("meet-your-hands")!), 7);
  // Three Magic Notes: 6 playing steps, then Hot Cross Buns and its unlit replay.
  assert.equal(maxStars(unitById("three-magic-notes")!), 8);
});

test("a stored star count from before the change is capped at the unit's slots", () => {
  const unit = unitById("meet-your-hands")!;
  const p = { [unit.id]: { done: true, stars: 9 } };
  assert.equal(unitStars(unit.id, p), 7);
  assert.equal(unitStars("three-magic-notes", p), 0);
  assert.equal(unitStars("no-such-unit", { "no-such-unit": { done: true, stars: 4 } }), 0);
});

test("the star tally sums capped units and ignores unknown ids", () => {
  const p = {
    "meet-your-hands": { done: true, stars: 9 },
    "three-magic-notes": { done: true, stars: 3 },
    "retired-unit": { done: true, stars: 5 },
  };
  assert.equal(totalStars(p), 7 + 3);
});

test("the done line says what was played and never names a miss or help", () => {
  assert.equal(
    doneSummary({ notes: 44, song: "Hot Cross Buns", stars: 8, total: 8, noLight: true }),
    "You played 44 notes and all of Hot Cross Buns, then again without the light. Every star!",
  );
  assert.equal(
    doneSummary({ notes: 44, song: "Hot Cross Buns", stars: 6, total: 8, noLight: false }),
    "You played 44 notes and all of Hot Cross Buns twice. 6 stars!",
  );
  assert.equal(doneSummary({ notes: 12, song: null, stars: 1, total: 7 }), "You played 12 notes. 1 star!");
  assert.equal(doneSummary({ notes: 1, song: null, stars: 0, total: 7 }), "You played 1 note.");
  // A song's arrangement label stays off the card.
  assert.equal(
    doneSummary({ notes: 30, song: "Mary Had a Little Lamb (in G)", stars: 7, total: 7, noLight: true }),
    "You played 30 notes and all of Mary Had a Little Lamb, then again without the light. Every star!",
  );
  for (const stars of [0, 1, 3, 6]) {
    for (const noLight of [true, false]) {
      assert.doesNotMatch(doneSummary({ notes: 10, song: "Ode to Joy", stars, total: 8, noLight }), /miss|wrong|only|lost|help/i);
    }
  }
});
