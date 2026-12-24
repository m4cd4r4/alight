// One part of a lesson: one task, the line that says what to do now with its
// button, the picture and the keys, then the buttons nobody has to press. The rules are in walk.ts (at my pace) and timing.ts
// (with the beat); this file joins them to the keys, the MIDI keyboard and the clock.
//
// Mounted with a key per part, so every part starts from its own state.

import { useCallback, useEffect, useRef, useState } from "react";
import { getGraph, hasGraph } from "../../audio/context.ts";
import { MIDI_SOURCE } from "../../audio/sustain.ts";
import { notePlayed } from "../../components/quiet.ts";
import type { MidiInput } from "../../midi/useMidiInput.ts";
import { Keys } from "../../theory/kit/Keys.tsx";
import { MIDDLE_C, letterOf, midiOf, type KeyState } from "../../theory/kit/keys-model.ts";
import { MIDDLE_C_ROOM, middleC } from "../../theory/kit/marks.tsx";
import { isBlack, noteName, type Hand } from "../../hero/keys.ts";
import type { MicNoteEvent } from "../../mic/useMicInput.ts";
import { useTheoryInput } from "../../theory/kit/TheoryInput.tsx";
import { Segmented } from "../../v2/Segmented.tsx";
import { COPY, askFor, barAlone, freeCopy, goHigher, keepDown, keepHolding, lookFor, micBeat, nextPart, orPress, otherOctave, playBar, playUnlit, practiseBar, pressTo, resultOf, sameKey, thatWasThen } from "./copy.ts";
import { say, speaking, stopVoice } from "../voice-player.ts";
import { partLine, partText } from "./lines.ts";
import type { LessonKeys } from "./keys-shown.ts";
import { NoteStaff, TuneRoll, type Mark } from "./pictures.tsx";
import { countInOf, judgeRun, targetAt, toleranceAt, weakestBar, type Judged, type Press } from "./timing.ts";
import type { BackingNote, Help, Part, Target } from "./types.ts";
import { useRun } from "./useRun.ts";
import { useShort, useSideways } from "./useShort.ts";
import { MIC_REST_MS, afterPlayed, asHeard, asLowNote, barOf, barStart, canTime, handAt, heldUnder, isLeftOnly, isLit, lenOf, pressKey, showsLetters, stillToAdd, usesBothHands, walkFrom, type HeldNote, type Walk } from "./walk.ts";

type Speed = "slow" | "steady" | "quick";
const SPEEDS: Record<Speed, number> = { slow: 0.75, steady: 1, quick: 1.25 };
const SPEED_SEGMENTS = (Object.keys(SPEEDS) as Speed[]).map((value) => ({ value, label: COPY.speeds[value] }));

/** After a run or a part ends, how long the keys are left alone before one can start the next thing. */
const REST_MS = 1200;
/** The same after moving on, so one press never does two things. */
const MOVED_MS = 400;
const justMoved = () => performance.now() - REST_MS + MOVED_MS;

/** After the app makes a sound, how long the microphone is ignored, so it does not hear the app. */
const APP_SOUND_MS = 400;
/** The last count-in click is a beat before the first note. What the microphone hears earlier than this, in beats, is a click. */
const CLICK_TAIL = 0.5;
/** How long a key shows as pressed when the microphone hears it. */
const HEARD_MS = 300;

/** How an acoustic piano is checked: by the microphone, by the learner, or (none in use) not at all. */
export interface Ear {
  mode: "off" | "mic" | "self";
  /** While the microphone is being switched on: what to do. */
  waiting: string | null;
  /** It is listening to the quiet room, so the app must not play. */
  calibrating: boolean;
  onNote: (cb: (ev: MicNoteEvent) => void) => () => void;
  /** Tells the microphone which note is asked for now. */
  ask: (note: string | null) => void;
}

/** A browser plays no sound before the first click, and a MIDI key is not one. */
const canSound = () => (navigator.userActivation?.hasBeenActive ?? true) || (hasGraph() && getGraph().ctx.state === "running");

interface Action {
  id: string;
  label: string;
  run: () => void;
  primary?: boolean;
  /** The key that does it from a MIDI keyboard, and what it does ("go on"). */
  cue?: { midi: number; what: string };
}

/** By ear: the breath between a bar played back and the next one. */
const NEXT_BAR_MS = 700;

/** The key that starts a part, for moving on to it from the keys. Middle C stands in for a black key, which has no name yet. */
const firstKey = (part: Part): number => {
  const midi = part.targets[0]?.notes[0] ?? MIDDLE_C;
  return isBlack(midi) ? MIDDLE_C : midi;
};

/** The targets as notes for the app to play. */
const asNotes = (targets: readonly Target[]): BackingNote[] =>
  targets.flatMap((t) => t.notes.map((midi, i) => ({ start: t.start, len: lenOf(t, i), midi })));

interface PartViewProps {
  lessonId: string;
  part: Part;
  /** The keys on screen, the same for every part of a lesson. */
  keys: LessonKeys;
  /** Black keys have their names. */
  sharps: boolean;
  /** Where to pick up: the pass, and the target its bar starts on. */
  pass: number;
  at: number;
  /** The next part, or null at the end of the lesson. */
  next: Part | null;
  midi: MidiInput;
  ear: Ear;
  /** Move focus to the heading: the learner came from another part. */
  focus: boolean;
  /** Misses on one target that bring its light back. */
  helpAfter: number;
  /** Speak the instructions. */
  aloud: boolean;
  /** Something is open over the lesson: it is silent, and no key counts. */
  paused: boolean;
  /** What is open over the lesson sounds the MIDI keyboard itself. */
  silent: boolean;
  /** Said first, until a key is pressed. */
  note: string | null;
  onPlace: (pass: number, at: number) => void;
  /** `steady`: a run of this part kept the beat; null when nothing could check it. */
  onNext: (steady: boolean | null) => void;
}

export function PartView(props: PartViewProps) {
  const { lessonId, part, keys, sharps, pass: firstPass, at: firstAt, next, midi, ear, focus, helpAfter, aloud, paused, silent, note, onPlace, onNext } = props;
  const input = useTheoryInput();
  const run = useRun();
  const short = useShort();
  const sideways = useSideways();
  const { targets, barLen } = part;
  const passes: readonly Help[] = part.kind === "pace" ? part.passes : [];

  const [pass, setPass] = useState(Math.min(firstPass, Math.max(0, passes.length - 1)));
  const [walk, showWalk] = useState<Walk>(() => walkFrom(firstAt < targets.length ? barStart(targets, firstAt, barLen) : 0));
  // The notes of a chord can arrive before React draws the first of them, so presses are judged on this, not on `walk`.
  const walkNow = useRef(walk);
  const setWalk = (w: Walk) => {
    walkNow.current = w;
    showWalk(w);
  };
  /** This part (or this pass of it) has been played through. */
  const [done, setDone] = useState(false);
  const [judged, setJudged] = useState<Judged | null>(null);
  const [said, setSaid] = useState<string | null>(note);
  const [speed, setSpeed] = useState<Speed>("steady");
  /** The app is playing the notes to the learner, not the learner to the beat. */
  const [showing, setShowing] = useState(false);
  /** With the beat: the opening bars first, where the part has them. */
  const [warm, setWarm] = useState(part.kind === "beat" && !!part.warmUp);
  /** With the beat: one bar practised alone, or null. */
  const [bar, setBar] = useState<number | null>(null);
  const endedAt = useRef(justMoved());
  const [midiDown, setMidiDown] = useState<ReadonlySet<number>>(new Set());
  const held = useRef(new Set<number>());
  const presses = useRef<Press[]>([]);
  const keptBeat = useRef<boolean | null>(null);
  /** The key the microphone heard last, shown for a moment. */
  const [heardKey, setHeardKey] = useState<number | null>(null);
  const heardTimer = useRef<number | undefined>(undefined);
  const quietUntil = useRef(0);
  /** By ear: the bar has been played at least once. */
  const [heard, setHeard] = useState(false);
  const nextBar = useRef<number | undefined>(undefined);
  /** The bar where a held note was last let go too soon, so it is said once a bar. */
  const letGo = useRef<number | null>(null);
  /** Notes played in a free part. */
  const freeNotes = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const picture = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focus) heading.current?.focus({ preventScroll: true });
  }, [focus]);

  // On its side a phone has room for the keys and the line above them, so the page starts there.
  useEffect(() => {
    if (sideways) picture.current?.scrollIntoView({ block: "end" });
  }, [sideways]);

  // Read again when the words change: the next pass, or the whole part after its opening bars.
  useEffect(() => {
    if (!aloud) return;
    void say([partLine(lessonId, part, pass, warm)]);
    return stopVoice;
  }, [aloud, lessonId, part, pass, warm]);

  useEffect(
    () => () => {
      window.clearTimeout(nextBar.current);
      window.clearTimeout(heardTimer.current);
    },
    [],
  );

  const byEar = part.kind === "pace" && !!part.byEar;
  const free = part.kind === "free" ? freeCopy(part.keys.some(isBlack) ? "black" : "white") : null;
  const running = run.state === "running";
  const bpm = part.kind === "beat" ? part.bpm * SPEEDS[speed] : part.kind === "hear" || part.kind === "free" ? part.bpm : 84;
  const help: Help = part.kind === "beat" ? part.help : part.kind === "pace" ? passes[pass] : "lit";
  const target: Target | undefined = targets[walk.at];
  // The microphone would hear the app's part, so where the app plays along nothing is checked. Low notes it hears too unevenly to judge a beat.
  const unchecked = ear.mode === "self" || (ear.mode === "mic" && part.kind === "beat" && (!!part.backing || !canTime(targets)));
  const byMic = ear.mode === "mic" && !unchecked;
  // The stretch played with the beat, and the targets in it.
  const from = bar === null ? 0 : bar * barLen;
  const to = bar !== null ? from + barLen : warm && part.kind === "beat" && part.warmUp ? part.warmUp.to : part.beats;
  const firstIn = targets.findIndex((t) => t.start >= from - 1e-9);
  const stretch = targets.filter((t) => t.start >= from - 1e-9 && t.start < to - 1e-9);
  const isWhole = stretch.length === targets.length;
  /** After a run of the whole part: the bar to practise, shown and offered. */
  const weak = part.kind === "beat" && done && judged && isWhole && !judged.steady && judged.on > 0 ? weakestBar(targets, judged.hits, barLen) : null;

  /* ---- The app plays it ---- */

  const show = (first: number, last: number) => {
    stopVoice();
    setShowing(true);
    setSaid(null);
    run.start({
      bpm,
      from: first,
      to: last,
      barLen,
      countIn: 0,
      clicks: false,
      notes: [...asNotes(targets), ...(part.kind === "hear" ? (part.backing ?? []) : [])],
      onDone: () => {
        setShowing(false);
        if (part.kind !== "hear") return;
        endedAt.current = performance.now();
        setDone(true);
      },
    });
  };
  const showBar = (i = walk.at) => {
    const start = Math.floor((targets[i]?.start ?? 0) / barLen) * barLen;
    window.clearTimeout(nextBar.current);
    setHeard(true);
    show(start, start + barLen);
  };

  /* ---- The learner plays it with the beat ---- */

  const startBeat = () => {
    if (part.kind !== "beat") return;
    stopVoice();
    presses.current = [];
    setJudged(null);
    setDone(false);
    setSaid(null);
    setShowing(false);
    run.start({
      bpm,
      from,
      to,
      barLen,
      countIn: countInOf(barLen),
      // While the microphone listens only the count-in sounds.
      clicks: !byMic,
      notes: part.backing ?? [],
      soft: true,
      onDone: () => {
        endedAt.current = performance.now();
        setDone(true);
        if (unchecked && presses.current.length === 0) {
          setSaid(isWhole ? COPY.notChecked : COPY.notCheckedShort);
          return;
        }
        const j = judgeRun(stretch, presses.current, 60000 / bpm);
        keptBeat.current = keptBeat.current || (j.steady && isWhole);
        setJudged(j);
        setSaid(resultOf(j, part.names !== "tune" && stretch.some((t) => t.notes.length > 1), isWhole ? weakestBar(targets, j.hits, barLen) : null, byMic));
      },
    });
  };
  /* ---- The learner makes something up over the app ---- */

  const startFree = () => {
    if (part.kind !== "free") return;
    stopVoice();
    freeNotes.current = 0;
    setDone(false);
    setSaid(null);
    run.start({
      bpm,
      to: part.beats,
      barLen,
      countIn: 0,
      clicks: false,
      notes: part.backing,
      soft: true,
      onDone: () => {
        endedAt.current = performance.now();
        // Nothing is judged: playing at all is the whole task. On an acoustic piano it goes unheard.
        const played = freeNotes.current > 0;
        const unheard = !played && ear.mode !== "off";
        keptBeat.current = unheard ? null : played;
        setDone(played || unheard);
        setSaid(played ? COPY.freeDone : unheard ? COPY.freeOn : (free?.silent ?? null));
      },
    });
  };

  /** Change what is played with the beat: the whole part, or one bar of it. */
  const playOnly = (next: number | null) => {
    setWarm(false);
    setBar(next);
    setJudged(null);
    setDone(false);
    setSaid(null);
    endedAt.current = justMoved();
  };
  const stop = () => {
    quietUntil.current = performance.now() + APP_SOUND_MS;
    run.stop();
    setShowing(false);
    setJudged(null);
  };

  /* ---- One key down, from any input ---- */

  const down = (key: number, time: number, fromMidi: boolean) => {
    const m = asLowNote(targets, key);
    held.current.add(m);
    // From a MIDI keyboard the first key does what the main button does, so hands can stay on the keys. It is named by letter, so any octave does.
    if (fromMidi && cued?.cue && (cued.cue.midi - m) % 12 === 0 && performance.now() - endedAt.current > REST_MS) {
      cued.run();
      return;
    }
    if (part.kind === "beat") {
      const zero = run.zero();
      // The first key starts the clicks, so hands can stay on the keys.
      if (run.state === "idle" && zero === null && stretch[0].notes.includes(m) && performance.now() - endedAt.current > REST_MS) startBeat();
      if (!running || zero === null) return;
      presses.current = [...presses.current, { midi: m, time: time - zero }];
      setJudged(judgeRun(stretch, presses.current, 60000 / bpm));
      return;
    }
    if (part.kind === "free") {
      if (!part.keys.some((k) => (k - m) % 12 === 0)) return;
      if (run.state === "idle" && run.zero() === null && performance.now() - endedAt.current > REST_MS) startFree();
      freeNotes.current += 1;
      return;
    }
    const asked = targets[walkNow.current.at];
    if (part.kind !== "pace" || !asked) return;
    window.clearTimeout(nextBar.current);
    // Playing over the app's turn takes the turn back.
    if (run.state !== "idle") stop();
    const place = walkNow.current.at;
    const r = pressKey(walkNow.current, targets, m, held.current);
    setWalk(r.walk);
    if (r.result === "miss") {
      const lit = isLit(help, asked, barLen, r.walk.misses, helpAfter);
      setSaid(asked.ask ? thatWasThen(m, asked.ask, sharps) : byEar && !lit ? goHigher(m, asked, sharps) : lookFor(m, asked, sharps));
    } else if (r.result === "same") setSaid(sameKey(m));
    else if (r.result === "octave") setSaid(otherOctave(m, asked, sharps));
    else if (r.result === "part") setSaid(keepHolding(stillToAdd(r.walk, asked), asked));
    else setSaid(r.result === "hit" ? letGoEarly(place) : null);
    if (r.result === "done" || r.result === "hit") reached(r.walk.at);
  };
  /** Target `i` was played with a note let go that should still be down: said once a bar, and never a miss. */
  const letGoEarly = (i: number): string | null => {
    const bar = barOf(targets[i], barLen);
    const gone = heldUnder(targets, i).filter((h) => !held.current.has(targets[h.target].notes[h.note]));
    if (gone.length === 0 || letGo.current === bar) return null;
    letGo.current = bar;
    const from = gone[0].target;
    const said = keepDown(targets[from], gone.filter((h) => h.target === from).map((h) => targets[from].notes[h.note]));
    const then = targets[i + 1]?.ask;
    return then ? `${said} ${then}` : said;
  };
  /** The walk has moved on to target `i`: keep the place, and by ear play the next bar. */
  const reached = (i: number) => {
    if (i >= targets.length) {
      endedAt.current = performance.now();
      setDone(true);
      onPlace(pass + 1 < passes.length ? pass + 1 : pass, 0);
    } else if (barStart(targets, i, barLen) === i) {
      onPlace(pass, i);
      if (byEar) nextBar.current = window.setTimeout(() => live.current.showBar(i), NEXT_BAR_MS);
    }
  };
  /** "I played it": the learner checked it, not Alight. */
  const iPlayed = () => {
    const i = afterPlayed(targets, walkNow.current.at, barLen);
    window.clearTimeout(nextBar.current);
    setWalk(walkFrom(i));
    setSaid(null);
    reached(i);
  };
  /** A note from the microphone. It counts only while the learner is asked to play and the app is silent. */
  const hear = (key: number, time: number) => {
    if (paused || !byMic || showing || time < quietUntil.current || speaking()) return;
    let i = walkNow.current.at;
    if (part.kind === "beat") {
      const zero = run.zero();
      if (!running || zero === null) return;
      const pos = ((time - zero) * bpm) / 60000;
      if (pos < from - CLICK_TAIL) return;
      i = firstIn + targetAt(stretch, pos);
    } else if (part.kind !== "pace" || run.state !== "idle" || done) return;
    const m = asHeard(targets, i, key);
    setHeardKey(m);
    window.clearTimeout(heardTimer.current);
    heardTimer.current = window.setTimeout(() => setHeardKey(null), HEARD_MS);
    const before = walkNow.current.at;
    down(m, time, false);
    if (walkNow.current.at !== before) quietUntil.current = time + MIC_REST_MS;
    // It hears a note start, not how long the key is held.
    up(m);
  };
  const up = (key: number) => {
    held.current.delete(asLowNote(targets, key));
  };

  // The listeners below stay subscribed while the handlers change every render.
  const live = useRef({ down, up, hear, stop, input, showBar, paused, silent, busy: run.state !== "idle" });
  live.current = { down, up, hear, stop, input, showBar, paused, silent, busy: run.state !== "idle" };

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
          if (!live.current.silent) live.current.input?.press(m, MIDI_SOURCE);
          if (live.current.paused) return;
          if (canSound()) live.current.down(m, ev.time, true);
          else setSaid(COPY.wake);
        } else {
          live.current.input?.release(m, MIDI_SOURCE);
          live.current.up(m);
        }
      }),
    [onNote],
  );
  // An unplugged keyboard cannot send its note-offs.
  useEffect(() => {
    if (activeId !== null) return;
    setMidiDown(new Set());
    held.current.clear();
  }, [activeId]);

  const { onNote: onHeard, ask: askEar, mode } = ear;
  useEffect(
    () =>
      onHeard((ev) => {
        notePlayed();
        live.current.hear(midiOf(ev.note), ev.time);
      }),
    [onHeard],
  );
  // Switched on or off part-way: what was playing stops, so the room is quiet to listen to.
  const modeWas = useRef(mode);
  useEffect(() => {
    if (modeWas.current === mode) return;
    modeWas.current = mode;
    window.clearTimeout(nextBar.current);
    stopVoice();
    live.current.stop();
  }, [mode]);

  // The bar in hand is kept, so closing what was open carries on from it.
  useEffect(() => {
    if (!paused) return;
    window.clearTimeout(nextBar.current);
    stopVoice();
    if (live.current.busy) live.current.stop();
  }, [paused]);

  const keyDown = useCallback((m: number) => {
    const now = performance.now();
    quietUntil.current = now + APP_SOUND_MS;
    live.current.down(m, now, false);
  }, []);
  const keyUp = useCallback((m: number) => live.current.up(m), []);

  /* ---- What the picture and the keys show ---- */

  const sounding = targets.findIndex((t) => run.pos >= t.start - 1e-9 && run.pos < t.start + t.len - 1e-9);
  const asked = part.kind === "beat" ? firstIn + (running ? targetAt(stretch, run.pos) : 0) : walk.at;
  const wanted = part.kind === "pace" || part.kind === "beat" ? targets[asked] : undefined;
  const wantedName = wanted ? noteName(wanted.notes[0]) : null;
  useEffect(() => askEar(wantedName), [askEar, wantedName]);
  const at = showing ? Math.max(0, sounding) : weak !== null ? targets.findIndex((t) => t.start >= weak * barLen - 1e-9) : asked;

  const marks: Mark[] = targets.map((t, i) => {
    // By ear, a note shows once it is played, or when its light is back.
    if (byEar) return i < walk.at ? "done" : i === walk.at && walk.misses >= helpAfter ? "now" : "hidden";
    if (showing) return i === sounding && running ? "now" : "todo";
    if (part.kind === "hear") return "todo";
    if (part.kind === "pace") return i < walk.at ? "done" : i === walk.at ? "now" : "todo";
    if (i < firstIn || i >= firstIn + stretch.length) return "todo";
    if (unchecked && !judged) return running && i === asked ? "now" : "todo";
    if (judged?.hits[i - firstIn]) return "done";
    if (running ? run.pos > t.start + toleranceAt(targets, i) + 0.25 : done) return "gone";
    return running && i === asked ? "now" : "todo";
  });

  /** Still held from before, while the learner or the app plays on. */
  const holding: HeldNote[] = (part.kind === "pace" && !done && !showing) || running ? heldUnder(targets, showing ? sounding : asked) : [];

  const states: Record<number, KeyState> = {};
  const chips: Record<number, number> = {};
  const names: Record<number, string> = {};
  const finger = (t: Target) => t.notes.forEach((m, i) => (chips[m] = t.fingers[i]));
  // In a part with chords, a finger that moves between keys is numbered on the lit keys only, or it would show in two places.
  const spot: Record<string, number> = {};
  // So is a key that two fingers play in turn, as when the hand moves up in the Minuet.
  const by: Record<number, string> = {};
  const moves =
    targets.some((t) => t.notes.some((m, i) => (by[m] ??= `${handAt(t, i)}${t.fingers[i]}`) !== `${handAt(t, i)}${t.fingers[i]}`)) ||
    (targets.some((t) => t.chord) && targets.some((t) => t.notes.some((m, i) => (spot[`${handAt(t, i)}${t.fingers[i]}`] ??= m) !== m)));
  // B, under Middle C, belongs to the right hand in the G chord.
  const hands: Record<number, Hand> = {};
  const playedBy = (t: Target | undefined) => t?.notes.forEach((m, i) => (hands[m] = handAt(t, i)));
  targets.forEach(playedBy);
  // One key can belong to each hand in turn: the notes held, then the ones to play now, have the last word.
  holding.forEach(({ target, note }) => (hands[targets[target].notes[note]] = handAt(targets[target], note)));
  playedBy(targets[showing ? sounding : asked]);
  if (help === "lit") {
    targets.forEach((t) => {
      if (!moves) finger(t);
      // Black keys go by their place in the group until sharps are taught.
      t.notes.filter((m) => sharps || !isBlack(m)).forEach((m) => (names[m] = letterOf(m)));
    });
  }
  const lit = targets[asked];
  if (lit && !showing && !done && part.kind !== "hear" && isLit(help, lit, barLen, part.kind === "pace" ? walk.misses : 0, helpAfter)) {
    // A key to keep down is tinted, so it reads apart from the ones to press.
    holding.forEach(({ target, note }) => {
      const t = targets[target];
      states[t.notes[note]] = "soft";
      chips[t.notes[note]] = t.fingers[note];
    });
    finger(lit);
    lit.notes.forEach((m) => {
      states[m] = "mark";
      if (sharps || !isBlack(m)) names[m] = letterOf(m);
    });
  }
  if (part.kind === "free") {
    part.keys.forEach((m) => {
      states[m] = "mark";
      if (!isBlack(m)) names[m] = letterOf(m);
    });
  }
  // Where the left hand first finds its place, Middle C is the landmark.
  const landmark = part.picture === "keys" && isLeftOnly(targets);
  const pressed = new Set(midiDown);
  if (heardKey !== null) pressed.add(heardKey);
  // By ear, the keys do not show what is being played.
  if (!byEar && showing && running && sounding >= 0) {
    targets[sounding].notes.forEach((m) => pressed.add(m));
    holding.forEach((h) => pressed.add(targets[h.target].notes[h.note]));
  }

  /* ---- Words and buttons ---- */

  const text = bar !== null ? [barAlone(bar, barLen)] : partText(part, pass, warm);
  const morePasses = part.kind === "pace" && pass + 1 < passes.length;
  const stuck = part.kind === "pace" && !done && walk.misses >= helpAfter;

  const status = (() => {
    if (ear.waiting) return ear.waiting;
    if (run.loadError) return COPY.loadError;
    if (run.state === "loading") return COPY.loading;
    if (showing) return COPY.listening;
    if (free && running) return free.playing;
    if (running) return run.pos < from ? COPY.countIn : COPY.playing;
    if (said) return said;
    if (part.kind === "hear") return done ? COPY.heard : COPY.hearFirst;
    if (part.kind === "pace") {
      if (done) return COPY.passDone;
      // With no light, naming the note would give it away; the picture asks instead.
      if (target?.ask) return target.ask;
      if (target && ear.mode === "self" && (!byEar || heard)) return playBar(barOf(target, barLen));
      if (target && isLit(help, target, barLen, walk.misses, helpAfter)) return askFor(target);
      if (byEar) return heard ? COPY.yourTurn : COPY.earFirst;
      return target ? playUnlit(target, walk.at === 0) : "";
    }
    if (free) return free.keys;
    if (ear.mode === "mic") return !unchecked ? micBeat(barLen) : part.kind === "beat" && part.backing ? COPY.micBacking : COPY.micLow;
    if (ear.mode === "self") return COPY.selfBeat;
    return orPress(stretch[0]);
  })();

  const goOn = (primary: boolean): Action => ({
    id: "next",
    label: next ? nextPart(next.label) : COPY.finish,
    run: () => onNext(keptBeat.current),
    primary,
    cue: { midi: firstKey(next ?? part), what: next ? "go on" : "finish" },
  });
  const actions: Action[] = (() => {
    if (run.state !== "idle") return [{ id: "stop", label: COPY.stop, run: stop }];
    if (part.kind === "free") {
      const start = (primary: boolean): Action => ({ id: "start", label: done ? COPY.again : COPY.start, run: startFree, primary });
      return done ? [goOn(true), start(false)] : [start(true)];
    }
    const first = stretch[0].notes[0];
    if (part.kind === "hear") {
      const play = () => show(0, part.beats);
      return done
        ? [goOn(true), { id: "play", label: COPY.again, run: play }]
        : [{ id: "play", label: COPY.play, run: play, primary: true, cue: { midi: first, what: "listen" } }];
    }
    if (part.kind === "beat") {
      // No cue: the first key starts the clicks from any input (see down).
      if (!done) return [{ id: "start", label: COPY.start, run: startBeat, primary: true }];
      const again = (primary: boolean): Action => ({ id: "start", label: COPY.again, run: startBeat, primary, cue: { midi: first, what: "try again" } });
      const checkedSteady = judged ? judged.steady : unchecked;
      if (!isWhole) {
        const whole: Action = {
          id: "whole",
          label: COPY.whole,
          run: () => playOnly(null),
          primary: checkedSteady,
          cue: { midi: targets[0].notes[0], what: "play all of it" },
        };
        return checkedSteady ? [whole, again(false)] : [again(true), whole];
      }
      if (checkedSteady) return [goOn(true), again(false)];
      if (weak === null) return [again(true), goOn(false)];
      const bar1 = targets.find((t) => t.start >= weak * barLen - 1e-9) ?? targets[0];
      return [
        { id: "practise", label: practiseBar(weak), run: () => playOnly(weak), primary: true, cue: { midi: bar1.notes[0], what: "practise it" } },
        again(false),
        goOn(false),
      ];
    }
    if (done && morePasses) {
      const again = () => {
        setPass(pass + 1);
        setWalk(walkFrom());
        setDone(false);
        setSaid(null);
      };
      return [{ id: "pass", label: COPY.nextPass[passes[pass + 1]], run: again, primary: true, cue: { midi: first, what: "play it again" } }];
    }
    if (done) {
      const again = () => {
        setWalk(walkFrom());
        setDone(false);
      };
      return [goOn(true), { id: "again", label: COPY.again, run: again }];
    }
    const mine: Action[] = ear.mode === "self" ? [{ id: "mine", label: COPY.iPlayed, run: iPlayed, primary: true }] : [];
    if (byEar) {
      return heard
        ? [...mine, { id: "bar", label: COPY.hearBar, run: () => showBar() }]
        : [{ id: "play", label: COPY.play, run: () => showBar(), primary: true, cue: { midi: targets[walk.at].notes[0], what: "listen" } }];
    }
    const hearAll: Action = { id: "hear", label: COPY.hearIt, run: () => show(0, part.beats) };
    if (mine.length) return [...mine, hearAll];
    return stuck ? [hearAll, { id: "bar", label: COPY.hearBar, run: () => showBar() }] : [hearAll];
  })();
  /** The first button goes beside the line that says what to do; the others are there if wanted. */
  const [main, ...others] = actions;
  /** The line asks for something. After a run or a pass it says how that went, and the button is what comes next. */
  const asks = !done && !run.loadError && run.state !== "loading";
  const button = (a: Action) => (
    <button key={a.id} type="button" className={a.primary ? "lt-btn is-primary" : "lt-btn"} onClick={a.run} disabled={ear.calibrating}>
      {a.label}
    </button>
  );
  const speeds = part.kind === "beat" && run.state === "idle";
  /** What the first key does now, from a MIDI keyboard. */
  const cued = actions.find((a) => a.primary && a.cue);
  const cueText = midi.activeId !== null && cued?.cue ? pressTo(cued.cue.midi, cued.cue.what) : null;

  // A free part has no targets: its roll names the chords going by, the one sounding lit.
  const chords = part.kind === "free" ? (part.chords ?? []) : [];
  const chordNow = running ? chords.findIndex((t) => run.pos < t.start + t.len - 1e-9) : -1;
  const roll =
    chords.length > 0
      ? { part: { ...part, targets: chords }, marks: chords.map((_, i): Mark => (i === chordNow ? "now" : running && i < chordNow ? "done" : "todo")), at: Math.max(0, chordNow) }
      : { part, marks, at };
  const beat = running && (showing || run.pos >= from) ? Math.floor(run.pos) : null;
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
      {usesBothHands(targets) && midi.activeId === null ? <p className="th-text lt-text lt-turn">{part.picture === "roll" && part.names === "tune" ? COPY.turnForBar : COPY.turn}</p> : null}
      <div className="lt-now">
        <p className="lt-status" role="status">
          {asks ? (
            <span className="lt-tag" aria-hidden="true">
              {COPY.now}
            </span>
          ) : null}
          <span>
            {status}
            {cueText ? <span className="lt-cue"> {cueText}</span> : null}
          </span>
        </p>
        {button(main)}
      </div>
      <div className="th-picture lt-picture" ref={picture}>
        {part.picture === "roll" ? (
          <TuneRoll {...roll} held={holding} beat={beat} short={short} ahead={sideways ? "bar" : "row"} letters={showsLetters(part.names, help)} />
        ) : null}
        {part.picture === "staff" ? <NoteStaff part={part} marks={marks} struck={walk.struck} at={at} /> : null}
        <Keys
          label={part.picture === "keys" ? part.alt : "Your keyboard"}
          range={keys.wide}
          narrowRange={keys.narrow}
          states={states}
          hands={hands}
          names={names}
          chips={chips}
          bottom={landmark ? MIDDLE_C_ROOM : 0}
          overlay={landmark ? middleC : undefined}
          namesOnPress
          playable
          legible
          pressed={pressed}
          onPress={keyDown}
          onRelease={keyUp}
        />
      </div>
      {others.length > 0 || speeds ? (
        <div className="lt-controls" data-done={done || undefined}>
          {others.map(button)}
          {speeds ? <Segmented segments={SPEED_SEGMENTS} value={speed} onChange={setSpeed} label={COPY.speed} /> : null}
        </div>
      ) : null}
    </section>
  );
}
