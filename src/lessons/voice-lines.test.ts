import assert from "node:assert/strict";
import { test } from "node:test";
import { UNITS } from "../data/lessons.ts";
import { isTimedStep } from "./beat.ts";
import { runnerBubble } from "./copy.ts";
import { allLines, BEAT_LINES, clipFile, COMMON, findNote, spoken, thatWas } from "./voice-lines.ts";

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const CHROMATIC = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

test("every step has a unique slug id within its unit", () => {
  for (const unit of UNITS) {
    const ids = unit.steps.map((s) => s.id);
    for (const id of ids) assert.match(id, SLUG, `${unit.id}: "${id}"`);
    assert.equal(new Set(ids).size, ids.length, `${unit.id} repeats a step id`);
  }
});

test("every line id and clip file is unique, and an id never carries two texts", () => {
  const lines = allLines(UNITS);
  assert.equal(new Set(lines.map((l) => l.id)).size, lines.length);
  assert.equal(new Set(lines.map(clipFile)).size, lines.length);
});

test("the manifest holds every line the runner can show", () => {
  const known = new Map(allLines(UNITS).map((l) => [l.id, spoken(l)]));
  const seen = new Set<string>();
  const check = (args: Parameters<typeof runnerBubble>[0]) => {
    const { lines, sub } = runnerBubble(args);
    for (const l of sub ? [...lines, sub] : lines) {
      assert.equal(known.get(l.id), spoken(l), `runner line ${l.id} is missing from the manifest or differs`);
      seen.add(l.id);
    }
  };
  for (const unit of UNITS) {
    const song = unit.reward;
    const base = { unit, song, lastWrong: null, songLast: false, demoDone: false, target: null } as const;
    check({ ...base, phase: "intro", step: undefined, flash: "none" });
    for (const step of unit.steps) {
      const targets =
        step.kind === "note" || step.kind === "echo"
          ? [step.note]
          : step.kind === "pulse"
            ? [step.note ?? null]
            : step.kind === "sequence"
              ? step.notes.map((n) => n.note)
              : [null];
      for (const target of targets) {
        for (const flash of ["none", "correct"] as const) check({ ...base, phase: "step", step, flash, target });
        if (isTimedStep(step)) for (const beatLine of BEAT_LINES) check({ ...base, phase: "step", step, flash: "none", target, beatLine });
        for (const pc of CHROMATIC) check({ ...base, phase: "step", step, flash: "wrong", lastWrong: `${pc}4`, target });
      }
    }
    if (!song) continue;
    for (const demoDone of [false, true]) check({ ...base, phase: "listen", step: undefined, flash: "none", demoDone });
    for (const vn of song.notes) {
      for (const phase of ["play", "unlit"] as const) {
        check({ ...base, phase, step: undefined, flash: "none", target: vn.note });
        for (const lightCameBack of [false, true]) {
          check({ ...base, phase, step: undefined, flash: "correct", songLast: true, target: vn.note, lightCameBack });
        }
        for (const pc of CHROMATIC) check({ ...base, phase, step: undefined, flash: "wrong", lastWrong: `${pc}4`, target: vn.note });
      }
      check({ ...base, phase: "unlit", step: undefined, flash: "none", target: vn.note, hint: true });
    }
  }
  // Every manifest line is reachable, except unit done headings (shown on the done card).
  const unreached = [...known.keys()].filter((id) => !seen.has(id) && !id.endsWith(".done"));
  assert.deepEqual(unreached, []);
});

test("sharps read as words in the clip and as symbols in the bubble", () => {
  const line = thatWas("C#4");
  assert.equal(line.id, "note.that-was-c-sharp");
  assert.equal(line.text, "That was C♯.");
  assert.equal(spoken(line), "That was C sharp.");
  assert.equal(findNote("G4").say, undefined);
});

test("a clip file name changes when its words change", () => {
  assert.match(clipFile(COMMON.nice), /^common\.nice\.[0-9a-f]{8}\.mp3$/);
  assert.notEqual(clipFile(COMMON.nice), clipFile({ ...COMMON.nice, text: "Nice one!" }));
  assert.equal(clipFile(COMMON.nice), clipFile({ id: "common.nice", text: "Nice!" }));
});
