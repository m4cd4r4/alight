// The runner side of a timed step (the rules are in beat.ts): the beat the
// child plays along with, the echo's demo, the count while a note is held, and
// the one retry. The runner tells it about right presses and releases; it says
// when the step is over and whether the timing was kept.
//
// The beat clicks only while the mic is off (the mic would hear a click as a
// press); with the mic on the beat is the beat light alone.

import { useCallback, useEffect, useRef, useState } from "react";
import type { Piano } from "../audio/usePiano.ts";
import type { Step } from "../data/lessons.ts";
import {
  addPress,
  afterOff,
  BEAT_MS,
  expectedGaps,
  holdMs,
  isBeatStep,
  isHoldStep,
  keptIfStopped,
  NO_RUN,
  notesPlayed,
  onsets,
  pressCount,
  stoppedAfter,
} from "./beat.ts";
import { COMMON, type Line } from "./voice-lines.ts";
import { say, speaking } from "./voice-player.ts";

/** How long a "try again" line shows before the retry starts. */
const RETRY_PAUSE_MS = 1600;
/** An echo demo note's light, and the mic's deafness after the demo's last note. */
const DEMO_LIT_MS = 200;
const DEMO_TAIL_MS = 400;
/** Wait this long after a step starts before the beat or demo, so its prompt can begin. */
const START_DELAY_MS = 300;

export interface BeatStep {
  /** The dots: notes asked for and played (pulse, echo) or beats held (a held note). */
  dots: { total: number; on: number } | null;
  /** Bumps on each beat of the pulse and each counted beat of a hold, for the beat light. */
  tick: number;
  /** The echo's demo is playing; `demoLit` while one of its notes sounds. */
  demo: boolean;
  demoLit: boolean;
  /** What Robin is saying about the timing, if anything. */
  line: Line | null;
  /** A "try again" line is showing. */
  missed: boolean;
  /** Presses are not judged now (the demo, a retry line, the step ending). */
  ignoring: () => boolean;
  /** A right key went down / the held key came up, at `time` (performance.now ms). */
  press: (time: number) => void;
  release: (time: number) => void;
  /** A wrong key: this try starts over (it does not use up the retry). */
  restart: () => void;
  /** Echo: hear the rhythm again. */
  listenAgain: () => void;
}

interface Opts {
  micOn: boolean;
  piano: Piano;
  /** The step is over. `line` is what Robin says about it. */
  onDone: (kept: boolean, line: Line) => void;
}

/** Drive the timed step `step` (undefined when no step is active). `stepKey` changes with every new step. */
export function useBeatStep(step: Step | undefined, stepKey: string, { micOn, piano, onDone }: Opts): BeatStep {
  const beatStep = isBeatStep(step) ? step : undefined;
  const holdStep = isHoldStep(step) ? step : undefined;
  const gaps = beatStep ? expectedGaps(beatStep) : [];

  const [played, setPlayed] = useState(0);
  const [held, setHeld] = useState(0);
  const [tick, setTick] = useState(0);
  const [demo, setDemo] = useState(false);
  const [demoLit, setDemoLit] = useState(false);
  const [line, setLine] = useState<Line | null>(null);
  const [missed, setMissed] = useState(false);

  const runRef = useRef(NO_RUN);
  const retriesRef = useRef(0);
  const busyRef = useRef(false);
  const deafRef = useRef(false); // the demo is sounding
  const holdDownRef = useRef<number | null>(null);
  const timers = useRef<number[]>([]);
  const clockRef = useRef<number | null>(null);
  const holdRef = useRef<{ count: number; pass: number } | null>(null);
  const stoppedRef = useRef<number | null>(null);

  // The latest values, for timer callbacks.
  const live = useRef({ micOn, piano, onDone, beatStep, holdStep, gaps });
  live.current = { micOn, piano, onDone, beatStep, holdStep, gaps };

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  const afterVoice = (fn: () => void) => {
    const wait = () => (speaking() ? later(wait, 120) : fn());
    later(wait, START_DELAY_MS);
  };

  const clearHold = () => {
    if (holdRef.current) {
      window.clearInterval(holdRef.current.count);
      window.clearTimeout(holdRef.current.pass);
      holdRef.current = null;
    }
    holdDownRef.current = null;
  };
  const clearStopped = () => {
    if (stoppedRef.current) window.clearTimeout(stoppedRef.current);
    stoppedRef.current = null;
  };
  const clearAll = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    if (clockRef.current) window.clearInterval(clockRef.current);
    clockRef.current = null;
    clearHold();
    clearStopped();
  };

  const startClock = () => {
    let n = 0;
    const beat = () => {
      setTick((t) => t + 1);
      if (!live.current.micOn) live.current.piano.click(n % 4 === 0);
      n += 1;
    };
    beat();
    clockRef.current = window.setInterval(beat, BEAT_MS);
  };

  const playDemo = () => {
    const s = live.current.beatStep;
    if (s?.kind !== "echo") return;
    deafRef.current = true;
    setDemo(true);
    setLine(null);
    const times = onsets(s.rhythm);
    times.forEach((t) =>
      later(() => {
        setDemoLit(true);
        if (live.current.piano.ready) live.current.piano.playNote(s.note);
        later(() => setDemoLit(false), DEMO_LIT_MS);
      }, t),
    );
    const end = times[times.length - 1] + s.rhythm[s.rhythm.length - 1] * BEAT_MS;
    later(() => {
      setDemo(false);
      setLine(COMMON.yourTurn);
      void say([COMMON.yourTurn]);
    }, end);
    later(() => {
      deafRef.current = false;
    }, times[times.length - 1] + DEMO_TAIL_MS);
  };

  const finish = (kept: boolean) => {
    busyRef.current = true;
    clearAll();
    const said = kept ? (live.current.holdStep ? COMMON.heldIt : COMMON.keptBeat) : COMMON.goodTry;
    if (live.current.holdStep && kept) setHeld(live.current.holdStep.hold);
    setMissed(false);
    setLine(said);
    live.current.onDone(kept, said);
  };

  const off = () => {
    runRef.current = NO_RUN;
    setPlayed(0);
    setHeld(0);
    clearStopped();
    clearHold();
    if (afterOff(retriesRef.current) === "move-on") {
      finish(false);
      return;
    }
    retriesRef.current += 1;
    busyRef.current = true;
    const said = live.current.holdStep ? COMMON.holdLonger : COMMON.listenBeat;
    setMissed(true);
    setLine(said);
    void say([said], "feedback");
    later(() => {
      busyRef.current = false;
      setMissed(false);
      setLine(null);
      playDemo();
    }, RETRY_PAUSE_MS);
  };

  // A new step: start from nothing; a pulse starts its beat and an echo its demo once the prompt is under way.
  useEffect(() => {
    clearAll();
    runRef.current = NO_RUN;
    retriesRef.current = 0;
    busyRef.current = false;
    deafRef.current = false;
    setPlayed(0);
    setHeld(0);
    setTick(0);
    setDemo(beatStep?.kind === "echo"); // an echo's key stays dark until its demo has played
    setDemoLit(false);
    setLine(null);
    setMissed(false);
    if (beatStep?.kind === "pulse") afterVoice(startClock);
    if (beatStep?.kind === "echo") {
      deafRef.current = true; // until the demo has played
      afterVoice(playDemo);
    }
    return clearAll;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepKey]);

  const press = useCallback((time: number) => {
    if (busyRef.current || deafRef.current) return;
    const { beatStep: s, holdStep: h, gaps: g, micOn: mic } = live.current;
    if (h) {
      if (holdDownRef.current !== null) return;
      holdDownRef.current = time;
      let beats = 1;
      setHeld(1);
      setTick((t) => t + 1);
      if (!mic) live.current.piano.click(true);
      const count = window.setInterval(() => {
        beats = Math.min(beats + 1, h.hold);
        setHeld(beats);
        setTick((t) => t + 1);
        if (!live.current.micOn) live.current.piano.click(false);
      }, BEAT_MS);
      // The mic cannot hear a key come up, so there a held note counts as held.
      const pass = window.setTimeout(() => finish(true), holdMs(h.hold));
      holdRef.current = { count, pass };
      return;
    }
    if (!s) return;
    const r = addPress(runRef.current, time, g, { allowMissed: mic });
    runRef.current = r.run;
    setPlayed(notesPlayed(r.run, g));
    clearStopped();
    if (r.verdict === "kept") return finish(true);
    if (r.verdict === "off") return off();
    if (mic) {
      stoppedRef.current = window.setTimeout(() => {
        if (keptIfStopped(runRef.current, live.current.gaps, true)) finish(true);
      }, stoppedAfter(g) * BEAT_MS);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const release = useCallback((time: number) => {
    const h = live.current.holdStep;
    const down = holdDownRef.current;
    if (!h || down === null || busyRef.current) return;
    if (time - down < holdMs(h.hold)) off();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const restart = useCallback(() => {
    if (busyRef.current) return;
    runRef.current = NO_RUN;
    setPlayed(0);
    setHeld(0);
    clearStopped();
    clearHold();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const listenAgain = useCallback(() => {
    if (busyRef.current || deafRef.current) return;
    runRef.current = NO_RUN;
    setPlayed(0);
    clearStopped();
    playDemo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ignoring = useCallback(() => busyRef.current || deafRef.current, []);

  const dots = beatStep
    ? { total: pressCount(beatStep), on: played }
    : holdStep
      ? { total: holdStep.hold, on: held }
      : null;

  return { dots, tick, demo, demoLit, line, missed, ignoring, press, release, restart, listenAgain };
}
