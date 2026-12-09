import assert from "node:assert/strict";
import { test } from "node:test";
import { type Step, UNITS } from "../data/lessons.ts";
import {
  addPress,
  afterOff,
  BEAT_MS,
  type BeatRun,
  type BeatStep,
  expectedGaps,
  holdMs,
  isBeatStep,
  isHoldStep,
  keptIfStopped,
  NO_RUN,
  notesPlayed,
  onsets,
  pressCount,
  type Verdict,
} from "./beat.ts";

const pulse4: BeatStep = { id: "p", kind: "pulse", note: "C4", finger: 1, beats: 4, prompt: "" };
const echo: BeatStep = { id: "e", kind: "echo", note: "C4", finger: 1, rhythm: [1, 0.5, 0.5, 1], prompt: "" };

/** Feed press times (ms) through the judge; return each verdict and the final run. */
function play(step: BeatStep, times: number[], allowMissed = false): { verdicts: Verdict[]; run: BeatRun } {
  const gaps = expectedGaps(step);
  let run = NO_RUN;
  const verdicts: Verdict[] = [];
  for (const t of times) {
    const r = addPress(run, t, gaps, { allowMissed });
    run = r.run;
    verdicts.push(r.verdict);
  }
  return { verdicts, run };
}

const B = BEAT_MS;

test("a pulse expects one-beat gaps; an echo expects its rhythm's gaps", () => {
  assert.deepEqual(expectedGaps(pulse4), [1, 1, 1]);
  assert.deepEqual(expectedGaps(echo), [1, 0.5, 0.5]);
  assert.equal(pressCount(pulse4), 4);
  assert.equal(pressCount(echo), 4);
  assert.deepEqual(onsets([1, 0.5, 0.5, 1], 600), [0, 600, 900, 1200]);
});

test("four presses a beat apart keep the beat", () => {
  assert.deepEqual(play(pulse4, [0, B, 2 * B, 3 * B]).verdicts, ["going", "going", "going", "kept"]);
});

test("a constant lag on every press changes nothing: only the gaps count", () => {
  const lag = 280;
  assert.equal(play(pulse4, [lag, B + lag, 2 * B + lag, 3 * B + lag]).verdicts.at(-1), "kept");
});

test("each gap may be off by up to 30% of a beat, and no more", () => {
  const edge = 0.3 * B;
  assert.equal(play(pulse4, [0, B + edge, 2 * B, 3 * B - edge]).verdicts.at(-1), "kept");
  assert.equal(play(pulse4, [0, B + edge + 20]).verdicts[1], "off");
  assert.equal(play(pulse4, [0, B - edge - 20]).verdicts[1], "off");
});

test("an off gap ends the try and empties the run", () => {
  const { verdicts, run } = play(pulse4, [0, B, 1.6 * B]);
  assert.deepEqual(verdicts, ["going", "going", "off"]);
  assert.deepEqual(run, NO_RUN);
});

test("an echo is judged on its own rhythm: even taps miss the short notes", () => {
  assert.equal(play(echo, [0, B, 1.5 * B, 2 * B]).verdicts.at(-1), "kept");
  assert.equal(play(echo, [0, B, 2 * B]).verdicts.at(-1), "off");
});

test("a long pause starts again without judging", () => {
  const { verdicts, run } = play(pulse4, [0, B, 5 * B, 6 * B, 7 * B, 8 * B]);
  assert.deepEqual(verdicts, ["going", "going", "going", "going", "going", "kept"]);
  assert.equal(run.matched, 3);
});

test("on the mic a missed re-strike (a two-beat gap) is not a miss; on a screen it is", () => {
  const times = [0, B, 3 * B]; // the strike at 2B was not heard
  assert.equal(play(pulse4, times, true).verdicts.at(-1), "kept");
  assert.equal(play(pulse4, times, false).verdicts.at(-1), "off");
});

test("on the mic a run one short of the end is kept once the last beat has passed", () => {
  const gaps = expectedGaps(pulse4);
  const { run } = play(pulse4, [0, B, 2 * B], true);
  assert.equal(keptIfStopped(run, gaps, true), true);
  assert.equal(keptIfStopped(run, gaps, false), false);
  assert.equal(keptIfStopped(play(pulse4, [0, B], true).run, gaps, true), false);
});

test("the dots count notes played, including the first", () => {
  const gaps = expectedGaps(pulse4);
  assert.equal(notesPlayed(NO_RUN, gaps), 0);
  assert.equal(notesPlayed(play(pulse4, [0]).run, gaps), 1);
  assert.equal(notesPlayed(play(pulse4, [0, B, 3 * B], true).run, gaps), 4);
});

test("a held note must stay down for its beats, less the tolerance", () => {
  assert.equal(holdMs(2, 600), 1020);
  assert.equal(holdMs(4, 600), 2220);
});

test("one retry, then move on", () => {
  assert.equal(afterOff(0), "retry");
  assert.equal(afterOff(1), "move-on");
});

test("every unit has a timed step, and every timed step is well formed", () => {
  const timed = (s: Step) => isBeatStep(s) || isHoldStep(s);
  for (const unit of UNITS) {
    const steps = unit.steps.filter(timed);
    assert.ok(steps.length >= 1 && steps.length <= 2, `${unit.id} has ${steps.length} timed steps`);
    for (const step of steps) {
      if (step.kind === "pulse") {
        assert.ok(step.beats >= 4 && step.beats <= 8, `${unit.id}.${step.id} beats`);
        assert.ok(Boolean(step.note) !== Boolean(step.only), `${unit.id}.${step.id} needs a note or a key class`);
        if (step.note) assert.equal(typeof step.finger, "number", `${unit.id}.${step.id} finger`);
      }
      if (step.kind === "echo") {
        assert.ok(step.rhythm.length >= 3 && step.rhythm.length <= 4, `${unit.id}.${step.id} rhythm length`);
        assert.ok(new Set(expectedGaps(step)).size > 1, `${unit.id}.${step.id} is a rhythm, not even beats`);
      }
    }
  }
});
