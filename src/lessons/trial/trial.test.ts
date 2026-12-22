import { test } from "node:test";
import assert from "node:assert/strict";
import { findSection } from "../../theory/content/index.ts";
import { BUNS_CHORDS, findTrial, HOT_CROSS_BUNS, ROW_TUNE, TRIAL_LESSONS } from "./content.ts";
import { COPY, askFor, keepHolding, lookFor, namesOf, otherOctave, resultOf } from "./copy.ts";
import { parsePlaces } from "./store.ts";
import { judgeRun, lagOf, targetAt, toleranceAt, type Press } from "./timing.ts";
import type { Target } from "./types.ts";
import { barStart, isLit, pressKey, walkFrom, type Walk } from "./walk.ts";

const parts = TRIAL_LESSONS.flatMap((l) => l.parts.map((part) => ({ id: `${l.id}/${part.id}`, part })));
const C: Target = { start: 0, len: 4, notes: [60, 64, 67], fingers: [1, 3, 5] };
const single = (start: number, midi: number): Target => ({ start, len: 1, notes: [midi], fingers: [1] });

/* ---- Content ---- */

test("two lessons, six parts each, in the plan's order", () => {
  assert.deepEqual(TRIAL_LESSONS.map((l) => [l.n, l.id]), [[2, "hot-cross-buns"], [8, "the-c-chord"]]);
  for (const l of TRIAL_LESSONS) assert.deepEqual(l.parts.map((p) => p.id), ["hear", "find", "pace", "beat", "no-light", "use"]);
  assert.equal(findTrial("nope"), undefined);
});

test("targets fill their part in order, inside it, with a finger for every note", () => {
  for (const { id, part } of parts) {
    let end = 0;
    for (const t of part.targets) {
      assert.ok(Math.abs(t.start - end) < 1e-9, `${id}: gap or overlap at beat ${t.start}`);
      assert.equal(t.notes.length, t.fingers.length, id);
      end = t.start + t.len;
    }
    assert.ok(Math.abs(end - part.beats) < 1e-9, `${id}: ends at ${end}, not ${part.beats}`);
    assert.equal(part.beats % part.barLen, 0, id);
  }
});

test("Hot Cross Buns keeps its rhythm: the penny notes are half a beat, buns is two", () => {
  assert.equal(HOT_CROSS_BUNS.length, 17);
  assert.deepEqual(HOT_CROSS_BUNS.slice(0, 3).map((t) => [t.notes[0], t.len]), [[64, 1], [62, 1], [60, 2]]);
  assert.deepEqual(HOT_CROSS_BUNS.slice(6, 14).map((t) => t.len), Array(8).fill(0.5));
});

test("the app's own notes stay clear of the learner's and inside the part", () => {
  assert.ok(BUNS_CHORDS.every((n) => n.midi < 60 && n.start + n.len <= 16));
  assert.ok(ROW_TUNE.every((n) => n.midi > 67));
  const last = ROW_TUNE[ROW_TUNE.length - 1];
  assert.ok(Math.abs(last.start + last.len - 16) < 1e-9);
  // A line of the song starts on every fourth beat.
  for (const b of [0, 4, 8, 12]) assert.ok(ROW_TUNE.some((n) => Math.abs(n.start - b) < 1e-9), `beat ${b}`);
});

test("words follow the Theory style: short sentences, no banned signs", () => {
  const said = TRIAL_LESSONS.flatMap((l) => [l.lead, l.ability, l.keysHint, ...l.parts.flatMap((p) => [p.heading, ...p.text, ...(p.kind === "pace" ? (p.passText ?? []).flat() : [])])]);
  for (const s of [...said, ...Object.values(COPY).filter((v): v is string => typeof v === "string")]) {
    assert.ok(!/[—–…!]|\.\.\./.test(s), `banned sign: ${s}`);
    assert.ok(!/\b(easy|simple|just|obviously|wrong|mistake)\b/i.test(s), `banned word: ${s}`);
  }
  for (const s of said.flatMap((t) => t.split(/(?<=\.) /))) assert.ok(s.split(" ").length <= 13, `long sentence: ${s}`);
});

test("each lesson links to a real Theory section", () => {
  for (const l of TRIAL_LESSONS) assert.ok(findSection(l.theory.section), l.theory.section);
});

/* ---- At my pace ---- */

function play(walk: Walk, targets: readonly Target[], keys: number[], held = new Set<number>()) {
  const results: string[] = [];
  for (const k of keys) {
    held.add(k);
    const r = pressKey(walk, targets, k, held);
    walk = r.walk;
    results.push(r.result);
  }
  return { walk, results };
}

test("a chord counts only when all its notes are down together", () => {
  assert.deepEqual(play(walkFrom(), [C], [60, 64, 67]).results, ["part", "part", "done"]);
  // One at a time, letting go between: never complete.
  let walk = walkFrom();
  for (const k of [60, 64, 67]) walk = pressKey(walk, [C], k, new Set([k])).walk;
  assert.deepEqual(walk, { at: 0, struck: [67], misses: 0 });
});

test("holding a chord down does not play the next one", () => {
  const held = new Set<number>();
  const first = play(walkFrom(), [C, C], [60, 64, 67], held);
  assert.equal(first.walk.at, 1);
  const again = play(first.walk, [C, C], [67], held);
  assert.deepEqual(again.results, ["part"]);
  assert.deepEqual(play(again.walk, [C, C], [60, 64], held).results, ["part", "done"]);
});

test("a miss is counted; another octave is not; a lingering key does not matter", () => {
  const t = [single(0, 60), single(1, 62)];
  assert.deepEqual(play(walkFrom(), t, [65, 72, 48, 60, 62]).results, ["miss", "octave", "octave", "hit", "done"]);
  assert.equal(pressKey(walkFrom(), t, 65, new Set([65])).walk.misses, 1);
  assert.equal(pressKey(walkFrom(2), t, 65, new Set([65])).result, "done");
});

test("light fades by pass and comes back after two misses", () => {
  assert.equal(isLit("lit", single(1, 60), 4), true);
  assert.equal(isLit("first", single(4, 60), 4), true);
  assert.equal(isLit("first", single(5, 60), 4), false);
  assert.equal(isLit("none", single(4, 60), 4), false);
  assert.equal(isLit("none", single(5, 60), 4, 1), false);
  assert.equal(isLit("none", single(5, 60), 4, 2), true);
});

test("a bar starts at its first target", () => {
  assert.equal(barStart(HOT_CROSS_BUNS, 9, 4), 6);
  assert.equal(barStart(HOT_CROSS_BUNS, 0, 4), 0);
  assert.equal(barStart(HOT_CROSS_BUNS, 99, 4), 0);
});

/* ---- With the beat ---- */

const BEAT = 60000 / 72;
const perfect = (lag = 0): Press[] => HOT_CROSS_BUNS.map((t) => ({ midi: t.notes[0], time: t.start * BEAT + lag }));

test("a steady lag is taken off, so a slow cable costs nothing", () => {
  for (const lag of [0, 60, 150, -80]) {
    const j = judgeRun(HOT_CROSS_BUNS, perfect(lag), BEAT);
    assert.equal(j.on, 17, `lag ${lag}`);
    assert.ok(j.steady);
  }
  assert.equal(Math.round(lagOf(HOT_CROSS_BUNS, perfect(120), BEAT)), 120);
});

test("uneven playing is caught: every other note late by half a beat", () => {
  const presses = perfect().map((p, i) => (i % 2 ? { ...p, time: p.time + BEAT / 2 } : p));
  const j = judgeRun(HOT_CROSS_BUNS, presses, BEAT);
  assert.ok(j.on < 14, `${j.on}`);
  assert.equal(j.steady, false);
});

test("equal note lengths, the old Listen fault, are not on the beat", () => {
  const j = judgeRun(HOT_CROSS_BUNS, HOT_CROSS_BUNS.map((t, i) => ({ midi: t.notes[0], time: i * BEAT })), BEAT);
  assert.equal(j.steady, false);
});

test("hammering one key is not steady playing, and silence scores nothing", () => {
  const hammer = Array.from({ length: 80 }, (_, i) => ({ midi: 60, time: i * BEAT * 0.2 }));
  assert.equal(judgeRun(HOT_CROSS_BUNS, hammer, BEAT).steady, false);
  assert.deepEqual(judgeRun([C], [], BEAT), { hits: [false], on: 0, stray: 0, steady: false });
});

test("a chord is on the beat with all its notes, rolled a little", () => {
  const rolled = [{ midi: 60, time: 0 }, { midi: 64, time: 12 }, { midi: 67, time: 30 }];
  assert.equal(judgeRun([C], rolled, BEAT).on, 1);
  assert.equal(judgeRun([C], rolled.slice(0, 2), BEAT).on, 0);
});

test("tolerance narrows where notes come fast", () => {
  assert.equal(toleranceAt(HOT_CROSS_BUNS, 1), 0.3);
  assert.equal(toleranceAt(HOT_CROSS_BUNS, 7), 0.25);
});

test("the next key shows half-way through the wait for it", () => {
  assert.equal(targetAt(HOT_CROSS_BUNS, -4), 0);
  assert.equal(targetAt(HOT_CROSS_BUNS, 0.4), 0);
  assert.equal(targetAt(HOT_CROSS_BUNS, 0.5), 1);
  assert.equal(targetAt(HOT_CROSS_BUNS, 99), 16);
});

/* ---- Words and storage ---- */

test("feedback names what was played and what to look for", () => {
  assert.equal(namesOf([60, 64, 67]), "C, E and G");
  assert.equal(askFor(single(0, 62)), "Play D.");
  assert.equal(askFor(C), "Play C, E and G together.");
  assert.equal(keepHolding([64, 67]), "Keep holding. Add E and G.");
  assert.equal(lookFor(65, single(0, 62)), "That was F. Look for D.");
  assert.equal(otherOctave(72, single(0, 60)), "That is C, one octave too high. Move down.");
  assert.equal(otherOctave(36, C), "That is C, 2 octaves too low. Move up.");
  assert.match(resultOf(judgeRun([C], [], BEAT), true), /heard no chords/);
  assert.equal(resultOf(judgeRun(HOT_CROSS_BUNS, perfect(), BEAT), false), "17 of 17 notes on the beat. That is steady.");
});

test("a saved place survives; rubbish starts from the top", () => {
  assert.deepEqual(parsePlaces('{"a":{"part":2,"pass":1,"at":6,"done":true}}').a, { part: 2, pass: 1, at: 6, done: true });
  assert.deepEqual(parsePlaces('{"a":{"part":-1,"at":"x"}}').a, { part: 0, pass: 0, at: 0, done: false });
  for (const raw of [null, "", "nope", "[]", "null", '{"a":3}']) assert.deepEqual(parsePlaces(raw), {});
});
