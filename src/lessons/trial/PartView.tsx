// One part of a trial lesson: one task, its picture, the keys, one line of
// feedback and the buttons. The rules are in walk.ts (at my pace) and timing.ts
// (with the beat); this file joins them to the keys, the MIDI keyboard and the clock.
//
// Mounted with a key per part, so every part starts from its own state.

import { useCallback, useEffect, useRef, useState } from "react";
import type { MidiInput } from "../../midi/useMidiInput.ts";
import { Keys } from "../../theory/kit/Keys.tsx";
import { letterOf, midiOf, rangeOf, type KeyState } from "../../theory/kit/keys-model.ts";
import { useTheoryInput } from "../../theory/kit/TheoryInput.tsx";
import { Segmented } from "../../v2/Segmented.tsx";
import { COPY, askFor, keepHolding, lookFor, nextPart, otherOctave, resultOf } from "./copy.ts";
import { ChordStaff, TuneRoll, type Mark } from "./pictures.tsx";
import { judgeRun, targetAt, toleranceAt, type Judged, type Press } from "./timing.ts";
import type { BackingNote, Help, Part, Target } from "./types.ts";
import { useRun } from "./useRun.ts";
import { MISSES_FOR_HELP, barStart, isLit, pressKey, stillToAdd, walkFrom, type Walk } from "./walk.ts";

const WIDE_RANGE = rangeOf("C3", "C5");
const NARROW_RANGE = rangeOf("C4", "C5");

type Speed = "slow" | "steady" | "quick";
const SPEEDS: Record<Speed, number> = { slow: 0.75, steady: 1, quick: 1.25 };
const SPEED_SEGMENTS = (Object.keys(SPEEDS) as Speed[]).map((value) => ({ value, label: COPY.speeds[value] }));

/** The targets as notes for the app to play. */
const asNotes = (targets: readonly Target[]): BackingNote[] =>
  targets.flatMap((t) => t.notes.map((midi) => ({ start: t.start, len: t.len, midi })));

interface PartViewProps {
  part: Part;
  /** Where to pick up: the pass, and the target its bar starts on. */
  pass: number;
  at: number;
  /** The next part's name, or null at the end of the lesson. */
  nextLabel: string | null;
  midi: MidiInput;
  /** Move focus to the heading: the learner came from another part. */
  focus: boolean;
  onPlace: (pass: number, at: number) => void;
  /** `steady`: a run of this part kept the beat. */
  onNext: (steady: boolean) => void;
}

export function PartView({ part, pass: firstPass, at: firstAt, nextLabel, midi, focus, onPlace, onNext }: PartViewProps) {
  const input = useTheoryInput();
  const run = useRun();
  const { targets, barLen } = part;
  const passes: readonly Help[] = part.kind === "pace" ? part.passes : [];

  const [pass, setPass] = useState(Math.min(firstPass, Math.max(0, passes.length - 1)));
  const [walk, setWalk] = useState<Walk>(() => walkFrom(firstAt < targets.length ? barStart(targets, firstAt, barLen) : 0));
  /** This part (or this pass of it) has been played through. */
  const [done, setDone] = useState(false);
  const [judged, setJudged] = useState<Judged | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [speed, setSpeed] = useState<Speed>("steady");
  /** The app is playing the notes to the learner, not the learner to the beat. */
  const [showing, setShowing] = useState(false);
  const [midiDown, setMidiDown] = useState<ReadonlySet<number>>(new Set());
  const held = useRef(new Set<number>());
  const presses = useRef<Press[]>([]);
  const keptBeat = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focus) heading.current?.focus({ preventScroll: true });
  }, [focus]);

  const running = run.state === "running";
  const bpm = part.kind === "beat" ? part.bpm * SPEEDS[speed] : part.kind === "hear" ? part.bpm : 84;
  const help: Help = part.kind === "beat" ? part.help : part.kind === "pace" ? passes[pass] : "lit";
  const target: Target | undefined = targets[walk.at];

  /* ---- The app plays it ---- */

  const show = (from: number, to: number) => {
    setShowing(true);
    setSaid(null);
    run.start({
      bpm,
      from,
      to,
      barLen,
      countIn: 0,
      clicks: false,
      notes: asNotes(targets),
      onDone: () => {
        setShowing(false);
        if (part.kind === "hear") setDone(true);
      },
    });
  };
  const showBar = () => {
    const from = Math.floor((target?.start ?? 0) / barLen) * barLen;
    show(from, from + barLen);
  };

  /* ---- The learner plays it with the beat ---- */

  const startBeat = () => {
    if (part.kind !== "beat") return;
    presses.current = [];
    setJudged(null);
    setDone(false);
    setSaid(null);
    setShowing(false);
    run.start({
      bpm,
      to: part.beats,
      barLen,
      countIn: 4,
      clicks: true,
      notes: part.backing ?? [],
      soft: true,
      onDone: () => {
        const j = judgeRun(targets, presses.current, 60000 / bpm);
        if (j.steady) keptBeat.current = true;
        setJudged(j);
        setDone(true);
        setSaid(resultOf(j, targets.some((t) => t.notes.length > 1)));
      },
    });
  };
  const stop = () => {
    run.stop();
    setShowing(false);
    setJudged(null);
  };

  /* ---- One key down, from any input ---- */

  const down = (m: number, time: number) => {
    held.current.add(m);
    if (part.kind === "beat") {
      const zero = run.zero();
      if (!running || zero === null) return;
      presses.current = [...presses.current, { midi: m, time: time - zero }];
      setJudged(judgeRun(targets, presses.current, 60000 / bpm));
      return;
    }
    if (part.kind !== "pace" || done || !target) return;
    // Playing over the app's turn takes the turn back.
    if (run.state !== "idle") stop();
    const r = pressKey(walk, targets, m, held.current);
    setWalk(r.walk);
    if (r.result === "miss") setSaid(lookFor(m, target));
    else if (r.result === "octave") setSaid(otherOctave(m, target));
    else if (r.result === "part") setSaid(keepHolding(stillToAdd(r.walk, target)));
    else setSaid(null);
    if (r.result === "done") {
      setDone(true);
      onPlace(pass + 1 < passes.length ? pass + 1 : pass, 0);
    } else if (r.result === "hit" && barStart(targets, r.walk.at, barLen) === r.walk.at) {
      onPlace(pass, r.walk.at);
    }
  };
  const up = (m: number) => {
    held.current.delete(m);
  };

  // The listeners below stay subscribed while the handlers change every render.
  const live = useRef({ down, up, input });
  live.current = { down, up, input };

  const { onNote, activeId } = midi;
  useEffect(
    () =>
      onNote((ev) => {
        const m = midiOf(ev.note);
        const on = ev.type === "on";
        setMidiDown((s) => {
          const n = new Set(s);
          if (on) n.add(m);
          else n.delete(m);
          return n;
        });
        if (on) {
          live.current.input?.play(m);
          live.current.down(m, ev.time);
        } else live.current.up(m);
      }),
    [onNote],
  );
  // An unplugged keyboard cannot send its note-offs.
  useEffect(() => {
    if (activeId !== null) return;
    setMidiDown(new Set());
    held.current.clear();
  }, [activeId]);

  const keyDown = useCallback((m: number) => live.current.down(m, performance.now()), []);
  const keyUp = useCallback((m: number) => live.current.up(m), []);

  /* ---- What the picture and the keys show ---- */

  const sounding = targets.findIndex((t) => run.pos >= t.start - 1e-9 && run.pos < t.start + t.len - 1e-9);
  const asked = part.kind === "beat" ? (running ? targetAt(targets, run.pos) : 0) : walk.at;
  const at = showing ? Math.max(0, sounding) : asked;

  const marks: Mark[] = targets.map((t, i) => {
    if (showing) return i === sounding && running ? "now" : "todo";
    if (part.kind === "hear") return "todo";
    if (part.kind === "pace") return i < walk.at ? "done" : i === walk.at ? "now" : "todo";
    if (judged?.hits[i]) return "done";
    if (running ? run.pos > t.start + toleranceAt(targets, i) + 0.25 : done) return "gone";
    return running && i === asked ? "now" : "todo";
  });

  const states: Record<number, KeyState> = {};
  const chips: Record<number, number> = {};
  const names: Record<number, string> = {};
  const finger = (t: Target) => t.notes.forEach((m, i) => (chips[m] = t.fingers[i]));
  if (help === "lit") {
    targets.forEach((t) => {
      finger(t);
      t.notes.forEach((m) => (names[m] = letterOf(m)));
    });
  }
  const lit = targets[asked];
  if (lit && !showing && !done && part.kind !== "hear" && isLit(help, lit, barLen, part.kind === "pace" ? walk.misses : 0)) {
    finger(lit);
    lit.notes.forEach((m) => {
      states[m] = "mark";
      names[m] = letterOf(m);
    });
  }
  const pressed = new Set(midiDown);
  if (showing && running && sounding >= 0) targets[sounding].notes.forEach((m) => pressed.add(m));

  /* ---- Words and buttons ---- */

  const text = (part.kind === "pace" && part.passText?.[pass]) || part.text;
  const morePasses = part.kind === "pace" && pass + 1 < passes.length;
  const stuck = part.kind === "pace" && !done && walk.misses >= MISSES_FOR_HELP;

  const status = (() => {
    if (run.loadError) return COPY.loadError;
    if (run.state === "loading") return COPY.loading;
    if (showing) return COPY.listening;
    if (running) return run.pos < 0 ? COPY.countIn : COPY.playing;
    if (part.kind === "hear") return done ? COPY.heard : "";
    if (said) return said;
    if (part.kind === "pace") {
      if (done) return COPY.passDone;
      // With no light, naming the note would give it away; the picture asks instead.
      return target && isLit(help, target, barLen, walk.misses) ? askFor(target) : "";
    }
    return "";
  })();

  const next = (primary: boolean) => (
    <button key="next" type="button" className={primary ? "lt-btn is-primary" : "lt-btn"} onClick={() => onNext(keptBeat.current)}>
      {nextLabel ? nextPart(nextLabel) : COPY.finish}
    </button>
  );
  const button = (key: string, label: string, onClick: () => void, primary = false) => (
    <button key={key} type="button" className={primary ? "lt-btn is-primary" : "lt-btn"} onClick={onClick}>
      {label}
    </button>
  );
  const buttons = (() => {
    if (run.state !== "idle") return [button("stop", COPY.stop, stop)];
    if (part.kind === "hear") {
      const play = () => show(0, part.beats);
      return done ? [next(true), button("play", COPY.again, play)] : [button("play", COPY.play, play, true)];
    }
    if (part.kind === "beat") {
      if (!judged || !done) return [button("start", COPY.start, startBeat, true)];
      return judged.steady ? [next(true), button("start", COPY.again, startBeat)] : [button("start", COPY.again, startBeat, true), next(false)];
    }
    if (done && morePasses) {
      const again = () => {
        setPass(pass + 1);
        setWalk(walkFrom());
        setDone(false);
        setSaid(null);
      };
      return [button("pass", COPY.nextPass, again, true)];
    }
    if (done) {
      const again = () => {
        setWalk(walkFrom());
        setDone(false);
      };
      return [next(true), button("again", COPY.again, again)];
    }
    return [button("hear", COPY.hearIt, () => show(0, part.beats)), ...(stuck ? [button("bar", COPY.hearBar, showBar)] : [])];
  })();

  const beat = running && run.pos >= 0 ? Math.floor(run.pos) : null;
  return (
    <section className="lt-part" aria-labelledby="lt-part-h">
      <h2 className="th-h2 lt-h2" id="lt-part-h" ref={heading} tabIndex={-1}>
        {part.heading}
      </h2>
      <p className="th-text lt-text">
        {text.map((l) => (
          <span key={l} className="th-line">
            {l}{" "}
          </span>
        ))}
      </p>
      <div className="th-picture lt-picture">
        {part.picture === "roll" ? (
          <TuneRoll part={part} marks={marks} at={at} beat={beat} letters={help !== "none" || !!part.chordName} />
        ) : null}
        {part.picture === "staff" ? <ChordStaff part={part} marks={marks} struck={walk.struck} /> : null}
        <Keys
          label={part.picture === "keys" ? part.alt : "Your keyboard"}
          range={WIDE_RANGE}
          narrowRange={NARROW_RANGE}
          states={states}
          names={names}
          chips={chips}
          namesOnPress
          playable
          legible
          pressed={pressed}
          onPress={keyDown}
          onRelease={keyUp}
        />
      </div>
      <p className="lt-status" role="status">
        {status}
      </p>
      <div className="lt-controls">
        {buttons}
        {part.kind === "beat" && run.state === "idle" ? (
          <Segmented segments={SPEED_SEGMENTS} value={speed} onChange={setSpeed} label={COPY.speed} />
        ) : null}
      </div>
    </section>
  );
}
