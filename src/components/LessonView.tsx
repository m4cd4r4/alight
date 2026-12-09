// The unit runner. Steps a child through one unit: friendly instructions, lit
// single-note targets and short phrases, free-play explorations, then a
// public-domain reward song they listen to and play back, then play once more
// without the light. Robin the companion reacts throughout; a star lights for
// each note or phrase played right first time (rules in lessons/stars.ts); a
// badge lands at the end.
//
// In the reward song a note's light fades once the child has played it right
// twice, and comes back after a miss or a pause (rules in lessons/fade.ts).
//
// Timed steps (a beat to play along with, a rhythm to echo, a note to hold) are
// judged on timing too; lessons/useBeatStep.ts runs them.
//
// One target note is active at any moment, so scoring is a simple equality
// check fed by both on-screen taps and live MIDI. Audio sounds every key the
// child presses - right or wrong - so they always hear what they did.

import { useCallback, useEffect, useRef, useState } from "react";
import { type RewardSong, type Step, unitById } from "../data/lessons.ts";
import { usePiano } from "../audio/usePiano.ts";
import { useMidiInput } from "../midi/useMidiInput.ts";
import { foldInto } from "../midi/fold.ts";
import { useMicInput } from "../mic/useMicInput.ts";
import { MIC_COPY } from "../mic/copy.ts";
import { isBeatStep, isHoldStep } from "../lessons/beat.ts";
import { type Phase, runnerBubble } from "../lessons/copy.ts";
import {
  type FadeCounts,
  HINT_AFTER_MS,
  lightBack,
  missBringsLight,
  NO_COUNTS,
  playedRight,
  type SongPass,
  showNext,
  targetLight,
} from "../lessons/fade.ts";
import { recordUnit } from "../lessons/progress.ts";
import { earnsStar, earnsUnlitStar, maxStars } from "../lessons/stars.ts";
import { useBeatStep } from "../lessons/useBeatStep.ts";
import { allLines, COMMON, doneLine, findNote, type Line, listenLine, playLine, stepVoice, thatWas } from "../lessons/voice-lines.ts";
import { hasClip, preloadVoice, say, speaking, stopVoice } from "../lessons/voice-player.ts";
import type { Hand, Light, VoicedNote } from "../music/types.ts";
import { navigate } from "../router.ts";
import { lessonTheoryPath } from "../theory/links.ts";
import { TheoryButton } from "../theory/TheoryButton.tsx";
import { Keyboard } from "./Keyboard.tsx";
import { Companion, type Mood } from "./lessons/Companion.tsx";
import { DoneCard } from "./lessons/DoneCard.tsx";
import { HearAgain } from "./lessons/HearAgain.tsx";
import { LessonsShell } from "./lessons/LessonsShell.tsx";
import { StarMeter } from "./lessons/StarMeter.tsx";

type Flash = "none" | "correct" | "wrong";

const isBlackKey = (note: string) => note.includes("#");

/** The song pass a phase is, if any: the reward song fades its light, the replay has none. */
const passOf = (phase: Phase): SongPass | null => (phase === "play" ? "fade" : phase === "unlit" ? "unlit" : null);

export function LessonView({ id }: { id: string }) {
  const unit = unitById(id);
  const piano = usePiano();
  const midi = useMidiInput();

  const [phase, setPhase] = useState<Phase>("intro");
  const [stepIndex, setStepIndex] = useState(0);
  const [noteIndex, setNoteIndex] = useState(0); // into a sequence / the song
  const [pressCount, setPressCount] = useState(0); // explore steps
  const [flash, setFlash] = useState<Flash>("none");
  const [lastWrong, setLastWrong] = useState<string | null>(null);
  const [lastRight, setLastRight] = useState<string | null>(null); // the key just played right, ringed during the flash
  const [stars, setStars] = useState(0);
  const [notes, setNotes] = useState(0); // keys played right this run, for the done card
  const [demoIndex, setDemoIndex] = useState(-1);
  const [demoDone, setDemoDone] = useState(false);
  const [counts, setCounts] = useState<FadeCounts>(NO_COUNTS); // right plays per song note, for the fade
  const [hint, setHint] = useState(false); // the current song note's light has been called back
  const [lightCameBack, setLightCameBack] = useState(false); // unlit replay: the light came back at least once
  const [pressTick, setPressTick] = useState(0); // bumps on every judged press, restarting the pause clock

  const cleanRef = useRef(true); // current step/song not missed yet
  const lockRef = useRef(false); // a correct answer is locked in, pending advance - ignore further presses
  const flashTimer = useRef<number | null>(null);
  const advanceTimer = useRef<number | null>(null);
  const demoTimers = useRef<number[]>([]);

  const steps = unit?.steps ?? [];
  const step: Step | undefined = steps[stepIndex];
  const song: RewardSong | null = unit?.reward ?? null;
  const totalStars = unit ? maxStars(unit) : 0;
  const pass = passOf(phase);
  const songTarget = pass && song ? song.notes[noteIndex] : undefined;
  const light: Light = pass && songTarget ? targetLight(pass, counts, songTarget.note, hint) : "lit";

  // The mic (acoustic piano) judges against the one note being asked for. In
  // an explore step the target is empty, so every struck note arrives as a
  // key of the right class, which is all explore needs (white/black, count).
  const micTarget: string[] = [];
  if (phase === "step" && (step?.kind === "note" || step?.kind === "echo")) micTarget.push(step.note);
  else if (phase === "step" && step?.kind === "pulse" && step.note) micTarget.push(step.note);
  else if (phase === "step" && step?.kind === "sequence" && step.notes[noteIndex]) micTarget.push(step.notes[noteIndex].note);
  else if (songTarget) micTarget.push(songTarget.note);
  const mic = useMicInput(micTarget, unit ? [unit.range] : []);
  const micOn = mic.status === "ready" || mic.status === "requesting";

  const clearTimers = useCallback(() => {
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    if (advanceTimer.current) window.clearTimeout(advanceTimer.current);
    demoTimers.current.forEach((t) => window.clearTimeout(t));
    demoTimers.current = [];
  }, []);

  // ---- progression -------------------------------------------------------

  const finish = useCallback(() => {
    lockRef.current = false;
    setPhase("done");
  }, []);

  const advanceStep = useCallback(() => {
    lockRef.current = false;
    cleanRef.current = true;
    setNoteIndex(0);
    setPressCount(0);
    setFlash("none");
    setLastWrong(null);
    setLastRight(null);
    if (stepIndex + 1 >= steps.length) {
      if (song) setPhase("listen");
      else finish();
    } else {
      setStepIndex(stepIndex + 1);
    }
  }, [stepIndex, steps.length, song, finish]);

  // After the song: the same song again, with no light.
  const startUnlit = useCallback(() => {
    lockRef.current = false;
    setNoteIndex(0);
    setHint(false);
    setLightCameBack(false);
    setFlash("none");
    setLastWrong(null);
    setLastRight(null);
    setPhase("unlit");
  }, []);

  const awardAndAdvance = useCallback((line: Line = COMMON.nice, ms = 520) => {
    lockRef.current = true;
    void say([line], "praise");
    if (step && earnsStar(step, cleanRef.current)) setStars((s) => Math.min(s + 1, totalStars));
    advanceTimer.current = window.setTimeout(advanceStep, ms);
  }, [advanceStep, step, totalStars]);

  // A timed step is over: its star needs the timing kept as well as no wrong key.
  const beatDone = useCallback((kept: boolean, line: Line) => {
    if (!kept) cleanRef.current = false;
    awardAndAdvance(line, 1000);
  }, [awardAndAdvance]);
  const beat = useBeatStep(phase === "step" ? step : undefined, `${phase}:${stepIndex}`, { micOn, piano, onDone: beatDone });
  const timed = phase === "step" && (isBeatStep(step) || isHoldStep(step));

  const flashThen = useCallback((kind: Flash, after: () => void, ms: number) => {
    setFlash(kind);
    flashTimer.current = window.setTimeout(after, ms);
  }, []);

  // ---- the active target -------------------------------------------------

  const targetNote = (): string | null => {
    if (phase === "step" && step) {
      if (step.kind === "note" || step.kind === "echo") return step.note;
      if (step.kind === "pulse") return step.note ?? null;
      if (step.kind === "sequence") return step.notes[noteIndex]?.note ?? null;
    }
    return songTarget?.note ?? null;
  };

  const handleCorrect = useCallback((note: string) => {
    setNotes((n) => n + 1);
    setLastRight(note);
    if (phase === "step" && step) {
      if (step.kind === "note") {
        flashThen("correct", () => setFlash("none"), 360);
        awardAndAdvance();
        return;
      }
      if (step.kind === "sequence") {
        const last = noteIndex + 1 >= step.notes.length;
        if (last) {
          flashThen("correct", () => setFlash("none"), 360);
          awardAndAdvance();
        } else {
          setNoteIndex((n) => n + 1);
          flashThen("correct", () => setFlash("none"), 200);
        }
        return;
      }
    }
    if (pass && song) {
      if (pass === "fade") setCounts((c) => playedRight(c, note));
      setHint(false);
      const last = noteIndex + 1 >= song.notes.length;
      if (!last) {
        setNoteIndex((n) => n + 1);
        flashThen("correct", () => setFlash("none"), 160);
        return;
      }
      lockRef.current = true;
      if (pass === "fade") {
        void say([COMMON.youDidIt], "praise");
        setStars((s) => Math.min(s + 1, totalStars)); // the song's star: played through
        flashThen("correct", startUnlit, 1100);
      } else {
        const clean = earnsUnlitStar(lightCameBack);
        void say([clean ? COMMON.noLightDone : COMMON.youDidIt], "praise");
        if (clean) setStars((s) => Math.min(s + 1, totalStars)); // the replay's star: no light needed
        flashThen("correct", finish, 900);
      }
    }
  }, [phase, pass, step, noteIndex, song, awardAndAdvance, flashThen, finish, startUnlit, totalStars, lightCameBack]);

  const handleWrong = useCallback((note: string, target: string) => {
    cleanRef.current = false;
    setLastWrong(note);
    if (pass && missBringsLight(pass)) {
      setHint(true);
      setCounts((c) => lightBack(c, target));
    }
    void say([pass ? COMMON.oops : thatWas(note), findNote(target)], "feedback");
    flashThen("wrong", () => setFlash((f) => (f === "wrong" ? "none" : f)), 620);
  }, [pass, flashThen]);

  const handleExplore = useCallback((note: string) => {
    if (phase !== "step" || step?.kind !== "explore") return;
    const ok = !step.only || (step.only === "black" ? isBlackKey(note) : !isBlackKey(note));
    if (!ok) return;
    const next = pressCount + 1;
    setPressCount(next);
    setNotes((n) => n + 1);
    if (next >= step.need) {
      setLastRight(note);
      flashThen("correct", () => setFlash("none"), 360);
      awardAndAdvance();
    }
  }, [phase, step, pressCount, flashThen, awardAndAdvance]);

  // A timed step judges every press, even mid-flash: a beat cannot wait for the ring to clear.
  const handleTimed = useCallback((note: string, time: number) => {
    if (!step || beat.ignoring()) return;
    if (step.kind === "pulse" && step.only === "black") {
      if (!isBlackKey(note)) return; // only black keys count, as in free play
    } else {
      const target = "note" in step ? step.note : undefined;
      if (!target) return;
      if (note !== target) {
        beat.restart();
        handleWrong(note, target);
        return;
      }
    }
    setNotes((n) => n + 1);
    setLastRight(note);
    setFlash("correct");
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash((f) => (f === "correct" ? "none" : f)), 140);
    beat.press(time);
  }, [step, beat, handleWrong]);

  const handleRelease = useCallback((note: string, time: number = performance.now()) => {
    if (phase === "step" && isHoldStep(step) && note === step.note) beat.release(time);
  }, [phase, step, beat]);

  // Every press (tap or MIDI note-on) sounds and is judged against the target.
  // While the mic listens nothing sounds: the speaker would be heard as a
  // second press (the Listen demo still plays; the mic is not judged then).
  const handlePress = useCallback((note: string, time: number = performance.now()) => {
    if (piano.ready && !micOn) piano.playNote(note);
    if (lockRef.current) return; // a correct answer is settling - ignore stray presses
    if (phase === "step" && step?.kind === "explore") {
      handleExplore(note);
      return;
    }
    if (timed) {
      handleTimed(note, time);
      return;
    }
    if (flash === "correct") return; // ignore extra presses mid-advance
    const target = targetNote();
    if (!target) return;
    setPressTick((t) => t + 1);
    if (note === target) handleCorrect(note);
    else handleWrong(note, target);
    // targetNote() reads render-time state; safe inside this memoised closure
    // because handlePress lists every dependency below.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [piano, micOn, phase, step, flash, noteIndex, song, timed, handleExplore, handleTimed, handleCorrect, handleWrong]);

  // Keep the MIDI subscription stable but always calling the latest handler.
  const handlerRef = useRef(handlePress);
  handlerRef.current = handlePress;
  const releaseRef = useRef(handleRelease);
  releaseRef.current = handleRelease;
  // A lesson shows one octave or so, and a small MIDI keyboard may not reach it:
  // a MIDI key outside the lesson's keys moves by octaves onto them (by name).
  const rangeRef = useRef(unit?.range);
  rangeRef.current = unit?.range;
  const foldMidi = (note: string) => (rangeRef.current ? foldInto(note, rangeRef.current.start, rangeRef.current.end) : note);
  useEffect(
    () =>
      midi.onNote((ev) => {
        const note = foldMidi(ev.note);
        return ev.type === "on" ? handlerRef.current(note, ev.time) : releaseRef.current(note, ev.time);
      }),
    // foldMidi reads only the ref, so the subscription stays stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [midi.onNote],
  );
  // Mic strikes (onsets) are judged like taps, except during the Listen demo.
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  // A clip coming out of the speaker is not a key press.
  useEffect(
    () =>
      mic.onNote(
        (ev) => (phaseRef.current === "step" || passOf(phaseRef.current) !== null) && !speaking() && handlerRef.current(ev.note, ev.time),
      ),
    [mic.onNote],
  );
  const connectMidi = () => {
    mic.disconnect();
    midi.connect();
  };
  const connectMic = () => {
    midi.disconnect();
    mic.connect();
  };
  useEffect(() => clearTimers, [clearTimers]);
  useEffect(() => stopVoice, []);

  // A pause brings a faded or hidden song note's light back. The clock restarts
  // on every press and waits while Robin is talking.
  useEffect(() => {
    if (!pass || !songTarget || light === "lit" || lockRef.current) return;
    const note = songTarget.note;
    let timer = 0;
    const tick = () => {
      if (speaking()) {
        timer = window.setTimeout(tick, HINT_AFTER_MS);
        return;
      }
      setHint(true);
      setCounts((c) => lightBack(c, note));
      if (pass === "unlit") {
        setLightCameBack(true);
        void say([COMMON.findLit], "feedback");
      }
    };
    timer = window.setTimeout(tick, HINT_AFTER_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pass, noteIndex, light, pressTick]);

  // Persist the result the moment the unit is completed.
  useEffect(() => {
    if (phase === "done" && unit) recordUnit(unit.id, stars);
    // record once on entering done; stars are settled by then
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Reward-song "listen" demo: light + sound each note in time, then hand over.
  const playDemo = useCallback(() => {
    if (!song) return;
    clearTimers();
    setDemoDone(false);
    setDemoIndex(-1);
    const beat = song.beat ?? 560;
    song.notes.forEach((vn, i) => {
      const t = window.setTimeout(() => {
        setDemoIndex(i);
        if (piano.ready) piano.playNote(vn.note);
      }, i * beat + 350);
      demoTimers.current.push(t);
    });
    const end = window.setTimeout(() => {
      setDemoIndex(-1);
      setDemoDone(true);
      void say([COMMON.yourTurn]);
    }, song.notes.length * beat + 500);
    demoTimers.current.push(end);
  }, [song, piano, clearTimers]);

  // Listen: say which song it is, then play the demo (at once when there is no clip).
  useEffect(() => {
    if (phase !== "listen" || !unit || !song) return;
    let live = true;
    void say([listenLine(unit, song)]).then(() => live && playDemo());
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Say each new step, the song's play line and the done heading as they arrive.
  useEffect(() => {
    if (!unit) return;
    if (phase === "step" && step) void say(stepVoice(unit, step));
    else if (phase === "play" && song) void say([playLine(unit, song)]);
    else if (phase === "unlit") void say([COMMON.noLight]);
    else if (phase === "done") void say([doneLine(unit)]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, stepIndex]);

  if (!unit) {
    navigate("/lessons", { replace: true });
    return null;
  }

  // ---- view helpers ------------------------------------------------------

  const start = () => {
    piano.prime();
    piano.arm();
    preloadVoice(allLines([unit]));
    setPhase("step");
  };

  const replay = () => {
    clearTimers();
    stopVoice();
    setPhase("intro");
    setStepIndex(0);
    setNoteIndex(0);
    setPressCount(0);
    setStars(0);
    setNotes(0);
    setFlash("none");
    setLastWrong(null);
    setLastRight(null);
    setCounts(NO_COUNTS);
    setHint(false);
    setLightCameBack(false);
    cleanRef.current = true;
    lockRef.current = false;
  };

  // The keyboard's lit target + faint next preview, by phase.
  const hand: Hand = (pass ? song?.hand : (step && "hand" in step ? step.hand : undefined)) ?? "right";
  let nowNotes: VoicedNote[] = [];
  let nextNotes: VoicedNote[] = [];
  if (phase === "step" && step) {
    if (step.kind === "note") nowNotes = [{ note: step.note, finger: step.finger }];
    if (step.kind === "pulse" && step.note) nowNotes = [{ note: step.note, finger: step.finger ?? 1 }];
    // An echo's key lights with each note of the demo, then stays lit for the child's turn.
    if (step.kind === "echo" && (!beat.demo || beat.demoLit)) nowNotes = [{ note: step.note, finger: step.finger }];
    if (step.kind === "sequence") {
      const cur = step.notes[noteIndex];
      if (cur) nowNotes = [cur];
      const nxt = step.notes[noteIndex + 1];
      if (nxt) nextNotes = [nxt];
    }
  } else if (phase === "listen" && song && demoIndex >= 0) {
    nowNotes = [song.notes[demoIndex]];
  } else if (pass && song && songTarget) {
    nowNotes = [songTarget];
    const nxt = song.notes[noteIndex + 1];
    if (nxt && showNext(pass, counts, light, nxt.note)) nextNotes = [nxt];
  }

  // The demo is heard by the mic too; only show what the mic hears when the
  // player is the one playing.
  const played = new Set<string>(micOn ? (phase === "listen" ? [] : mic.heldNotes) : [...midi.heldNotes].map(foldMidi));
  if (flash === "wrong" && lastWrong) played.add(lastWrong);
  const rightNotes = flash === "correct" && lastRight ? new Set([lastRight]) : undefined;

  const mood: Mood =
    phase === "done" ? "cheer" : flash === "wrong" || beat.missed ? "oops" : flash === "correct" ? "happy" : "idle";
  // The beat light (and a lit key) pulses on every beat; two class names so each beat restarts the animation.
  const beatClass = timed && beat.tick > 0 ? ` is-beat beat-${beat.tick % 2 ? "a" : "b"}` : "";

  const showKeyboard = phase === "listen" || pass !== null || (phase === "step" && step?.kind !== "say");
  const playing = phase === "step" || pass !== null;

  const { lines: bubbleLines, sub } = runnerBubble({
    phase,
    unit,
    step,
    song,
    flash,
    lastWrong,
    songLast: Boolean(song) && noteIndex + 1 >= (song?.notes.length ?? 0),
    demoDone,
    target: targetNote(),
    hint,
    lightCameBack,
    beatLine: beat.line,
  });
  const bubble = bubbleLines.map((l) => l.text).join(" ");
  const voiceNow = sub ? [...bubbleLines, sub] : bubbleLines;
  const hearAgain = () => {
    piano.arm();
    void say(voiceNow);
  };

  return (
    <LessonsShell>
      <div className="kid-runner">
        <div className="kid-runner-head">
          <a className="kid-back" href="/lessons" onClick={(e) => (e.preventDefault(), navigate("/lessons"))}>
            ← Map
          </a>
          <span className="kid-unit-name">{unit.title}</span>
          <TheoryButton to={lessonTheoryPath(unit.id)} className="th-book-btn" />
          <StarMeter total={totalStars} filled={stars} />
        </div>

        {phase === "done" ? (
          <DoneCard
            unitId={unit.id}
            unitN={unit.n}
            title={doneLine(unit).text}
            stars={stars}
            totalStars={totalStars}
            notes={notes}
            song={song?.title ?? null}
            noLight={Boolean(song) && !lightCameBack}
            onReplay={replay}
          />
        ) : (
          <>
            <div className="kid-stage">
              <Companion mood={mood} />
              <p className={`kid-bubble is-${flash}`} aria-live="polite">{bubble}</p>
              {sub && <p className="kid-bubble-sub">{sub.text}</p>}
              {/* The intro line is not spoken on arrival (no tap yet), so it offers "Hear it". */}
              {hasClip(voiceNow) && <HearAgain again={phase !== "intro"} onClick={hearAgain} />}
            </div>

            {showKeyboard && (
              <div className={`kid-keyboard${beatClass}`}>
                <Keyboard
                  hand={hand}
                  startNote={unit.range.start}
                  endNote={unit.range.end}
                  nowNotes={nowNotes}
                  nextNotes={nextNotes}
                  nowLight={light}
                  rightNotes={rightNotes}
                  size="xl"
                  showFingering
                  onPressNote={handlePress}
                  onReleaseNote={handleRelease}
                  playedNotes={played}
                />
              </div>
            )}

            <div className="kid-foot">
              {phase === "intro" && (
                <button type="button" className="kid-btn kid-primary kid-go" onClick={start}>Let's go!</button>
              )}

              {/* A text step has no star: "Got it!" just moves on, with no settle delay. */}
              {phase === "step" && step?.kind === "say" && (
                <button type="button" className="kid-btn kid-primary" onClick={advanceStep}>Got it!</button>
              )}

              {phase === "step" && step?.kind === "explore" && (
                <div className="kid-dots" aria-label={`${pressCount} of ${step.need}`}>
                  {Array.from({ length: step.need }, (_, i) => (
                    <span key={i} className={`kid-dot${i < pressCount ? " is-on" : ""}`} />
                  ))}
                </div>
              )}

              {timed && beat.dots && (
                <div className={`kid-beat${beatClass}`}>
                  <span className="kid-beat-light" aria-hidden="true" />
                  <div className="kid-dots" role="img" aria-label={`${beat.dots.on} of ${beat.dots.total}`}>
                    {Array.from({ length: beat.dots.total }, (_, i) => (
                      <span key={i} className={`kid-dot${i < beat.dots!.on ? " is-on" : ""}`} />
                    ))}
                  </div>
                </div>
              )}

              {phase === "step" && step?.kind === "echo" && (
                <button type="button" className="kid-btn" onClick={beat.listenAgain} disabled={beat.demo || beat.missed}>
                  Listen again
                </button>
              )}

              {phase === "listen" && (
                <div className="kid-actions">
                  <button type="button" className="kid-btn" onClick={playDemo} disabled={!demoDone && demoIndex >= 0}>
                    Listen again
                  </button>
                  <button type="button" className="kid-btn kid-primary" onClick={() => setPhase("play")} disabled={!demoDone}>
                    My turn!
                  </button>
                </div>
              )}

              {playing &&
                step?.kind !== "say" &&
                step?.kind !== "explore" &&
                midi.status !== "unsupported" &&
                midi.status !== "ready" && (
                  <button type="button" className="kid-link" onClick={connectMidi} disabled={midi.status === "requesting"}>
                    Plug in a real piano
                  </button>
                )}

              {playing &&
                step?.kind !== "say" &&
                step?.kind !== "explore" &&
                !micOn &&
                mic.status !== "unsupported" && (
                  <button type="button" className="kid-link" onClick={connectMic}>
                    {MIC_COPY.lessonConnect}
                  </button>
                )}
              {mic.status === "denied" && <p className="kid-mic-note">{MIC_COPY.denied}</p>}
              {micOn && phase !== "intro" && (
                <>
                  <p className="kid-mic-note" aria-live="polite">
                    {mic.status === "requesting" ? MIC_COPY.requesting : mic.calibrating ? MIC_COPY.calibrating : MIC_COPY.lessonOn}
                  </p>
                  <button type="button" className="kid-link" onClick={mic.disconnect}>
                    {MIC_COPY.lessonStop}
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </LessonsShell>
  );
}
