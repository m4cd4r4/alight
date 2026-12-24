// The Play view, rebuilt on the AppShell + primitive kit (slice 2b). Steps
// through a song one chord at a time, or follows it in time when an analysis
// Timeline is present. The engine underneath is unchanged: usePlayAlong drives
// the playhead, usePiano/engine/context make the sound, and the strike
// choreography (useChordStrikes + useChordScheduler) is kept verbatim - only the
// COMPOSITION is new. See docs/v2/PLAYVIEW-V1-MAP.md for the contract this
// preserves, and docs/v2/CODE-REVIEW-V1.md risk 5 for why the first-sound
// gesture->prime->unlock->deferred-toggle order below must not change.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { InstrumentId } from "../audio/instruments.ts";
import { MIDI_SOURCE } from "../audio/sustain.ts";
import { beatsPerBarFromSig, extendBeats } from "../audio/scheduler.ts";
import { usePiano } from "../audio/usePiano.ts";
import { useMetronome } from "../audio/useMetronome.ts";
import { isKeyCount, isSmallKeyboard, KEY_RANGES, LEFT_HAND, RIGHT_HAND, rangeCovering, type HandRange, type KeyCount } from "../music/hand-ranges.ts";
import { foldInto, foldVoiced, matchPlayed } from "../midi/fold.ts";
import { diatonicPads, type ChordPad } from "../music/chord-pads.ts";
import { brokenFigure, chordOfStep, stepOfChord, stepsPerChord } from "../music/broken.ts";
import { stripCards, voiceFigure } from "../music/figure.ts";
import { accompanyFigure, addedNotesAt, canAccompany } from "../music/accompany.ts";
import { partAt } from "../music/form.ts";
import { prettify } from "../music/notes.ts";
import { lyricSliceAt, timelineSymbols, type Timeline } from "../music/timeline.ts";
import { easiestShift, keyLabel, transposeSymbols } from "../music/transpose.ts";
import type { Song, VoicedNote, Voicing } from "../music/types.ts";
import { voiceSong } from "../music/voicing.ts";
import { useMidiAutoConnect } from "../midi/useMidiConnect.ts";
import { useMidiInput } from "../midi/useMidiInput.ts";
import { useMicInput } from "../mic/useMicInput.ts";
import { MIC_COPY } from "../mic/copy.ts";
import { scoreChord } from "../midi/score.ts";
import { usePlayAlong } from "../play/usePlayAlong.ts";
import { savePosition, takeResume } from "./recent.ts";
import { useChordScheduler } from "../play/useChordScheduler.ts";
import { useChordStrikes } from "../play/useChordStrikes.ts";
import { ChordLabel } from "../components/ChordLabel.tsx";
import { BarStaff } from "../components/BarStaff.tsx";
import { ChordStrip } from "../components/ChordStrip.tsx";
import { FullKeyboard } from "../components/FullKeyboard.tsx";
import { Keyboard } from "../components/Keyboard.tsx";
import { LyricsPanel } from "../components/LyricsPanel.tsx";
import { AppShell } from "./AppShell.tsx";
import { ModuleCard } from "./ModuleCard.tsx";
import { NavRailList, NavTabs } from "./NavTabs.tsx";
import { PlayAdvancedPanel } from "./PlayAdvancedPanel.tsx";
import { SmartChordRow } from "./SmartChordRow.tsx";
import { TransportPill } from "./TransportPill.tsx";
import { VersionPicker } from "./VersionPicker.tsx";
import { VERSION_PICKER } from "../features.ts";
import { TheoryButton } from "../theory/TheoryButton.tsx";
import { consumeGuideReturn, openGuide } from "../theory/open-guide.ts";
import type { GuideTarget } from "../music/guide-links.ts";
import { theoryPath } from "../theory/content/index.ts";
import {
  INSTRUMENT_OPTIONS,
  HandScroll,
  HARDER_VOICING,
  MAX_TRANSPOSE,
  lineIndexAt,
  NextChordCue,
  useCompactViewport,
} from "./play-support.tsx";
import { DotsIcon, PrevIcon, NextIcon } from "./icons.tsx";
import { isShown, type Feature } from "./reveal.ts";
import { useIntroReveal, useRevealState } from "./useIntroReveal.ts";
import { usePageTitle } from "../page-title.ts";

const BROKEN_JUDGING_COPY = "Broken chords is off while the mic or a MIDI keyboard checks your chords.";

// V2 is dark-identity (DESIGN-LANGUAGE.md): like the V2 Home this view is always
// dark. The stage stamps data-theme="dark" so the kept, colors_and_type-
// themed children (keyboards, chord label, strip, lyrics) render on the dark shell.
export function PlayView({
  song,
  timeline = null,
  shareUrl,
  onSwap,
}: {
  song: Song;
  timeline?: Timeline | null;
  onBack?: () => void;
  /** Load a different version of the same lookup (see VersionPicker). */
  onSwap?: (song: Song, timeline?: Timeline | null) => void;
  shareUrl?: string;
}) {
  usePageTitle(song.title);
  const authoredFigure = song.figure && song.figure.length ? song.figure : null;

  const [voicing, setVoicing] = useState<Voicing>(song.lockVoicing ?? "beginner");
  const [fingering, setFingering] = useState(true);
  const [allChords, setAllChords] = useState(false);
  const [stripLyrics, setStripLyrics] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  // Intro to the app (docs/intro/PROJECT-PLAN.md row 1): which features this device
  // has been shown. A hidden feature is not rendered, and its saved setting falls
  // back to the default until it shows.
  const [reveal, setReveal] = useRevealState();
  const has = useCallback((f: Feature) => isShown(reveal, f), [reveal]);
  const [keyboardView, setKeyboardView] = useState<"hands" | "full">(
    () => (typeof localStorage !== "undefined" && localStorage.getItem("alight:kbd-view") === "full" ? "full" : "hands"),
  );
  const [keyCount, setKeyCount] = useState<KeyCount>(() => {
    const saved = typeof localStorage !== "undefined" ? localStorage.getItem("alight:kbd-keys") : null;
    return isKeyCount(saved) ? saved : "61";
  });
  const [transpose, setTranspose] = useState(0);
  const [volume, setVolume] = useState(1);
  // Set when Play is pressed with Sound on but the sampler is still loading: hold
  // the clock until the piano is ready so the first chords don't fire silently.
  const [waitingForSound, setWaitingForSound] = useState(false);
  // The sampler load failed (offline): surface it instead of spinning on
  // "Loading sound" forever (review 3.2). Cleared on retry / a new song.
  const [soundError, setSoundError] = useState(false);
  // The saved Sound preference. What actually plays is `sound` below: forced
  // off while the mic listens (the speaker would be heard and scored).
  const [soundPref, setSound] = useState(() => {
    const saved = typeof localStorage !== "undefined" ? localStorage.getItem("alight:sound") : null;
    return saved !== "off";
  });
  const [metronome, setMetronome] = useState(
    () => typeof localStorage !== "undefined" && localStorage.getItem("alight:metronome") === "on",
  );
  const [showCoach, setShowCoach] = useState(
    () => !(typeof localStorage !== "undefined" && localStorage.getItem("alight:seen-coach") === "1"),
  );
  const [copied, setCopied] = useState(false);
  // A melody-only figure gets left-hand chords from its harmony labels unless the
  // player switches to "Melody only" (figures with their own left hand are as written).
  const [melodyOnly, setMelodyOnly] = useState(
    () => typeof localStorage !== "undefined" && localStorage.getItem("alight:melody-only") === "on",
  );
  const melodyOnlyOn = melodyOnly && has("more");
  const accompanies = useMemo(() => !!authoredFigure && canAccompany(authoredFigure), [authoredFigure]);
  const figure = useMemo(
    () => (authoredFigure && accompanies && !melodyOnlyOn ? accompanyFigure(authoredFigure, song.barChords) : authoredFigure),
    [authoredFigure, accompanies, melodyOnlyOn, song.barChords],
  );
  // Broken chords: a stepped chord song (no authored figure, no recording timeline)
  // plays each chord as single notes, one per beat. The saved choice is the
  // preference; whether it applies right now is `brokenOn`.
  const canBroken = !authoredFigure && !(timeline && timeline.chords.length > 0);
  const [brokenPref, setBrokenPref] = useState(
    () => typeof localStorage !== "undefined" && localStorage.getItem("alight:broken-chords") === "on",
  );
  // True while the mic or a MIDI keyboard is checking the player's chords: they judge
  // a whole chord, so broken chords steps aside (like Sound with the mic). Set by an
  // effect below, because the mic hook itself needs the steps.
  const [judging, setJudging] = useState(false);
  const brokenOn = brokenPref && has("broken") && canBroken && !judging;
  const allChordsOn = allChords && has("all-chords");
  const metronomeOn = metronome && has("beat");
  const kbdView = has("more") ? keyboardView : "hands";

  const piano = usePiano("chosen");
  const compact = useCompactViewport();

  const dismissCoach = useCallback(() => {
    setShowCoach(false);
    try {
      localStorage.setItem("alight:seen-coach", "1");
    } catch {
      /* storage unavailable */
    }
  }, []);

  const disabledVoicings = figure
    ? true
    : song.lockVoicing
      ? true
      : false;

  // Timeline chords (time-aligned) drive the keyboard when present; else the
  // song's own sequence. (PlayView.tsx:244 in V1.)
  const chordSymbols = useMemo(
    () => (timeline && timeline.chords.length ? timelineSymbols(timeline) : song.chords),
    [timeline, song.chords],
  );
  const chordStarts = useMemo(
    () => (timeline && timeline.chords.length ? timeline.chords.map((c) => c.start) : null),
    [timeline],
  );
  const metronomeBeats = useMemo(() => {
    const raw = timeline?.beats?.times;
    if (!raw || !raw.length) return null;
    return extendBeats(raw, timeline.beats!.bpm, timeline.duration);
  }, [timeline]);
  const shifted = useMemo(() => transposeSymbols(chordSymbols, transpose), [chordSymbols, transpose]);
  // A song's own metre wins; an analysed timeline reports its time signature.
  const beatsPerBar = song.beatsPerBar ?? beatsPerBarFromSig(timeline?.beats?.timeSignature);
  // The block chords, one step each. With broken chords on they stay the unit for
  // everything counted in chords (position, verse, lyrics, strip); the steps below
  // are their single notes, one per beat.
  const blockSteps = useMemo(() => (figure ? null : voiceSong(shifted, voicing)), [figure, shifted, voicing]);
  const perChord = brokenOn ? stepsPerChord(beatsPerBar) : 1;
  const brokenNotes = useMemo(
    () => (brokenOn && blockSteps ? brokenFigure(blockSteps, perChord) : null),
    [brokenOn, blockSteps, perChord],
  );
  const steps = useMemo(
    () => (figure ? voiceFigure(figure) : brokenNotes ? voiceFigure(brokenNotes) : blockSteps!),
    [figure, brokenNotes, blockSteps],
  );
  const count = steps.length;
  const chordCount = brokenOn && blockSteps ? blockSteps.length : count;

  // Keyed on the authored figure: the left-hand chords never change a step's
  // length, and a new stepBeats array would reset playback (usePlayAlong) when
  // "Melody only" is flipped mid-song.
  const figureClock = useMemo(
    () => (authoredFigure ? { stepBeats: authoredFigure.map((ev) => ev.beats), bpm: song.figureBpm } : null),
    [authoredFigure, song.figureBpm],
  );

  const pa = usePlayAlong(timeline, count, figureClock, beatsPerBar, perChord);

  const idx = count ? Math.min(pa.activeIndex, count - 1) : 0;
  const cur = steps[idx];
  // Where the player is in chords: equal to idx unless broken chords splits each chord.
  const chordIdx = chordOfStep(idx, perChord);
  // A stable handler, so the memoised staff does not redraw on every render; it reads the chord at tap time.
  const chordIdxRef = useRef(chordIdx);
  chordIdxRef.current = chordIdx;
  const onGuide = useCallback((target: GuideTarget) => openGuide(target, chordIdxRef.current), []);

  // A finished song reveals the next feature and plays its highlight.
  const intro = useIntroReveal({ state: reveal, setState: setReveal, idx, count, ended: pa.ended, playing: pa.isPlaying || pa.countingIn, panelOpen });
  // A song with no tempo cannot auto-advance, so its step buttons and Tap tempo show from the start.
  const shows = useCallback(
    (f: Feature) => has(f) || (!pa.canPlay && (f === "stepper" || f === "beat")),
    [has, pa.canPlay],
  );

  // Home's Continue card asks to resume mid-song; any other way in starts at the top.
  // Declared before the save below so the stored position is read before idx 0 overwrites it.
  const resumeTo = pa.goTo;
  useEffect(() => {
    // Back from a guide page opened off the staff's marks or chord names: pick up where the player left.
    // The chord rides in the history entry, so this works for a song opened from a link too.
    const back = consumeGuideReturn();
    if (back !== null) {
      if (back > 0 && back < chordCount) resumeTo(stepOfChord(back, perChord));
      return;
    }
    // The saved position is in chords, so it holds whether broken chords was on or off.
    const at = takeResume(song, undefined, undefined, chordCount);
    if (at > 0) resumeTo(stepOfChord(at, perChord));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    // Until a pending resume has landed, the position is still 0 - don't overwrite the stored spot with it.
    if (chordIdx === 0 && takeResume(song, undefined, undefined, chordCount) > 0) return;
    if (chordCount) savePosition(song, chordIdx, chordCount);
  }, [song, chordIdx, chordCount]);
  const nextStep = count ? steps[(idx + 1) % count] : undefined;
  // The "Next" label names the next chord; with broken chords the next step is often the same chord.
  const nextChordName = brokenOn && blockSteps ? blockSteps[(chordIdx + 1) % chordCount]?.name : nextStep?.name;

  // A tapped Smart-Chord pad shows its own notes and fingering until the song moves
  // on (a step, a jump, play, or a new song). The song's position is untouched.
  const [padStep, setPadStep] = useState<(typeof steps)[number] | null>(null);
  useEffect(() => { setPadStep(null); }, [idx, song, timeline, pa.isPlaying]);
  const shown = padStep ?? cur;

  const nowNotes = useMemo(
    () => (cur && !cur.unparseable ? [...cur.left, ...cur.right].map((n) => n.note) : []),
    [cur],
  );

  // Live input: a MIDI keyboard or the mic (acoustic piano), never both. The
  // keyboard connects by itself where MIDI is already allowed.
  const midi = useMidiInput();
  useMidiAutoConnect(midi);
  // A note-sequence song shows its melody where it is written, so each hand's
  // keyboard widens to cover that hand's notes; chord songs keep the fixed windows.
  const [leftRange, rightRange] = useMemo((): [HandRange, HandRange] => {
    if (!figure) return [LEFT_HAND, RIGHT_HAND];
    const notes = figure.flatMap((ev) => [...ev.struck, ...(ev.held ?? [])]);
    const of = (hand: "left" | "right") => notes.filter((n) => n.hand === hand).map((n) => n.note);
    return [rangeCovering(LEFT_HAND, of("left")), rangeCovering(RIGHT_HAND, of("right"))];
  }, [figure]);
  const micRanges = useMemo(
    () => (kbdView === "full" ? [KEY_RANGES[keyCount]] : [leftRange, rightRange]),
    [kbdView, keyCount, leftRange, rightRange],
  );
  // Left-hand chords added under a melody (accompany.ts) sound and light, but the
  // mic and MIDI score the melody alone: the added notes are neither asked for nor
  // counted as extra.
  const addedNow = useMemo(
    () => (authoredFigure && figure ? addedNotesAt(authoredFigure, figure, idx) : new Set<string>()),
    [authoredFigure, figure, idx],
  );
  const judgedNotes = useMemo(() => nowNotes.filter((n) => !addedNow.has(n)), [nowNotes, addedNow]);
  // The mic judges against the keys actually lit (a tapped pad shows its own).
  const litNotes = useMemo(
    () => (shown && !shown.unparseable ? [...shown.left, ...shown.right].map((n) => n.note) : []),
    [shown],
  );
  const litJudged = useMemo(
    () => (padStep ? litNotes : litNotes.filter((n) => !addedNow.has(n))),
    [padStep, litNotes, addedNow],
  );
  const mic = useMicInput(litJudged, micRanges);
  const micOn = mic.status === "ready" || mic.status === "requesting";
  const sound = (has("sound-input") ? soundPref : true) && !micOn;
  const midiOn = midi.status === "ready";
  // MIDI can be on with no keyboard plugged in; only a keyboard checks chords.
  const keyboardOn = midi.activeId !== null;
  useEffect(() => { setJudging(micOn || keyboardOn); }, [micOn, keyboardOn]);
  // A small MIDI keyboard (25/32/37 keys) cannot reach both hand windows at once,
  // so a played note counts as the lit key of the same name, in any octave.
  const smallKeys = isSmallKeyboard(keyCount);
  const playedNotes = useMemo(
    () => (micOn ? mic.heldNotes : midiOn && smallKeys ? matchPlayed(midi.heldNotes, litNotes) : midi.heldNotes),
    [micOn, mic.heldNotes, midiOn, smallKeys, midi.heldNotes, litNotes],
  );
  const playedJudged = useMemo(
    (): ReadonlySet<string> => (addedNow.size ? new Set([...playedNotes].filter((n) => !addedNow.has(n))) : playedNotes),
    [playedNotes, addedNow],
  );
  const onMidiToggle = useCallback(
    (on: boolean) => {
      if (on) {
        mic.disconnect();
        midi.connect();
      } else midi.disconnect();
    },
    [mic.disconnect, midi.connect, midi.disconnect],
  );
  const onMicToggle = useCallback(
    (on: boolean) => {
      if (on) {
        midi.disconnect();
        mic.connect();
      } else mic.disconnect();
    },
    [mic.connect, mic.disconnect, midi.disconnect],
  );

  // "Start the intro again": back to the base, with this song's session settings at their defaults
  // so nothing hidden keeps acting (the saved ones already fall back while hidden).
  const introRestart = intro.restart;
  const { setSpeed: paSetSpeed, setCountInEnabled: paSetCountIn, clearLoop: paClearLoop } = pa;
  const restartIntro = useCallback(() => {
    introRestart();
    setAllChords(false);
    setStripLyrics(false);
    setVoicing(song.lockVoicing ?? "beginner");
    setTranspose(0);
    setFingering(true);
    paSetSpeed(1);
    paSetCountIn(false);
    paClearLoop();
    mic.disconnect();
  }, [introRestart, song.lockVoicing, paSetSpeed, paSetCountIn, paClearLoop, mic.disconnect]);

  // Broken chords: the grid keeps one card per CHORD (the block steps), so two
  // bars of the same chord stay two cards and a tap jumps to that chord's first note.
  const stripSteps = brokenOn && blockSteps ? blockSteps : steps;
  const cards = useMemo(() => stripCards(stripSteps, !!figure), [stripSteps, figure]);
  const cardCount = cards.length;
  const activeCardNo = Math.max(1, cards.findIndex((c) => chordIdx >= c.startIndex && chordIdx <= c.endIndex) + 1);

  // Smart-Chord pads: diatonic triads of the (transposed) key actually playing.
  const pads = useMemo(() => diatonicPads(shifted), [shifted]);

  const goPrev = useCallback(() => { dismissCoach(); pa.prev(); }, [pa, dismissCoach]);
  const goNext = useCallback(() => { dismissCoach(); pa.next(); }, [pa, dismissCoach]);
  // Depends on pa.goTo, not pa: pa is a new object every render, which would give the memoised
  // ChordStrip (the All chords grid) a new onSelect each time and make it redraw every card.
  const paGoTo = pa.goTo;
  const goTo = useCallback((i: number) => { dismissCoach(); paGoTo(i); }, [paGoTo, dismissCoach]);
  // The strip counts chords; the playhead counts steps.
  const goToChord = useCallback(
    (i: number) => { dismissCoach(); paGoTo(stepOfChord(i, perChord)); },
    [paGoTo, dismissCoach, perChord],
  );

  // --- The first-sound chain (keep-verbatim ordering, review risk 5) ----------
  // gesture -> prime (Sound on) / arm (metronome or count-in) -> if not ready
  // yet, hold via waitingForSound and let the deferred effect resume once ready.
  const requestPlay = useCallback(() => {
    setSoundError(false);
    if (sound) piano.prime();
    else if (metronomeOn || pa.countInEnabled) piano.arm();
    if (sound && !piano.ready) {
      setWaitingForSound(true);
      return;
    }
    pa.togglePlay();
  }, [sound, metronomeOn, piano, pa]);

  const onTransportToggle = useCallback(() => {
    dismissCoach();
    if (waitingForSound) { setWaitingForSound(false); return; }
    if (pa.isPlaying || pa.countingIn) { pa.togglePlay(); return; }
    requestPlay();
  }, [dismissCoach, waitingForSound, pa, requestPlay]);

  // Sampler resolved (or failed) while a start was pending. Ready -> run the
  // clock now; failed -> surface the error instead of spinning (review 3.2).
  useEffect(() => {
    if (!waitingForSound) return;
    if (piano.ready) {
      setWaitingForSound(false);
      pa.togglePlay();
    } else if (piano.loadError) {
      setWaitingForSound(false);
      setSoundError(true);
    }
  }, [waitingForSound, piano.ready, piano.loadError, pa]);

  // A new song clears any pending start / stale error so they can't fire on the
  // wrong track.
  useEffect(() => {
    setWaitingForSound(false);
    setSoundError(false);
  }, [timeline, song]);

  const onSound = useCallback(
    (on: boolean) => {
      setSound(on);
      if (on) { setSoundError(false); piano.prime(); }
    },
    [piano],
  );
  const pressNote = useCallback(
    (note: string) => {
      dismissCoach();
      piano.prime();
      piano.keys.press(note, "pointer");
    },
    [piano, dismissCoach],
  );
  const releaseNote = useCallback((note: string) => piano.keys.release(note, "pointer"), [piano.keys]);

  // Tap a Smart-Chord pad: prime from the gesture, then sound the voiced triad
  // (mirrors pressNote - engine no-ops until the sampler is loaded).
  const onPlayPad = useCallback(
    (pad: ChordPad) => {
      dismissCoach();
      piano.prime();
      const step = voiceSong([pad.symbol], voicing)[0];
      if (!step || step.unparseable) return;
      setPadStep(step);
      if (!sound) return;
      const notes = [...step.left, ...step.right].map((n) => n.note);
      piano.playChord(notes, { manual: true });
    },
    [piano, sound, voicing, dismissCoach],
  );

  const liveScore = useMemo(() => scoreChord(new Set(judgedNotes), playedJudged), [judgedNotes, playedJudged]);
  const scoreLine =
    `${liveScore.correct.length}/${judgedNotes.length} notes` +
    (liveScore.extra.length ? ` - ${liveScore.extra.length} extra` : "") +
    (liveScore.complete ? " - complete" : "");
  const midiReadout =
    midi.status !== "ready"
      ? null
      : !midi.activeId
        ? "No MIDI device detected - plug one in, or tap the keys."
        : judgedNotes.length === 0
          ? "Press the lit keys."
          : scoreLine;
  // The mic's score uses the same scoreChord shape as MIDI: the mapped
  // heldNotes put one key per extra class, so "1 extra" means one wrong note name.
  const micReadout =
    mic.status === "unsupported"
      ? MIC_COPY.unsupported
      : mic.status === "denied"
        ? MIC_COPY.denied
        : mic.status === "requesting"
          ? MIC_COPY.requesting
          : mic.status !== "ready"
            ? null
            : mic.calibrating
              ? MIC_COPY.calibrating
              : judgedNotes.length === 0
                ? MIC_COPY.listening
                : scoreLine;

  useEffect(() => {
    try { localStorage.setItem("alight:sound", soundPref ? "on" : "off"); } catch { /* storage unavailable */ }
  }, [soundPref]);
  useEffect(() => {
    try { localStorage.setItem("alight:metronome", metronome ? "on" : "off"); } catch { /* storage unavailable */ }
  }, [metronome]);
  useEffect(() => {
    try { localStorage.setItem("alight:melody-only", melodyOnly ? "on" : "off"); } catch { /* storage unavailable */ }
  }, [melodyOnly]);
  useEffect(() => {
    try { localStorage.setItem("alight:broken-chords", brokenPref ? "on" : "off"); } catch { /* storage unavailable */ }
  }, [brokenPref]);
  useEffect(() => {
    try {
      localStorage.setItem("alight:kbd-view", keyboardView);
      localStorage.setItem("alight:kbd-keys", keyCount);
    } catch { /* storage unavailable */ }
  }, [keyboardView, keyCount]);

  // Strike a chord through the sampler. Figure songs strike each note (rings
  // alongside the held bass); chord songs strike a block. (PlayView.tsx:412.)
  const strikeNotes = useCallback(
    (notes: string[]) => {
      if (!sound || !piano.ready || notes.length === 0) return;
      if (figure || brokenOn) {
        for (const note of notes) piano.playNote(note, { melody: true });
      } else {
        piano.playChord(notes, { manual: !pa.timed });
      }
    },
    [sound, piano.ready, piano.playChord, piano.playNote, figure, brokenOn, pa.timed],
  );

  const notesFor = useCallback(
    (i: number) => {
      const s = steps[i];
      return s && !s.unparseable ? [...s.left, ...s.right].map((n) => n.note) : [];
    },
    [steps],
  );

  // Timed onsets are look-ahead scheduled (review 3.1); stepping/jumping/start
  // stay render-driven in useChordStrikes.
  const scheduler = useChordScheduler({
    enabled: sound,
    playing: pa.isPlaying,
    chords: pa.timed && timeline && !figure ? timeline.chords : null,
    getCurrentTime: pa.getCurrentTime,
    speed: pa.speed,
    loopEndTime: pa.loop && timeline ? timeline.chords[pa.loop.end]?.end ?? timeline.duration : Infinity,
    notesFor,
    strike: strikeNotes,
  });

  // Turning broken chords on or off moves the playhead (same chord, different step). That
  // move is not an onset, so it stays silent.
  const brokenSeen = useRef(brokenOn);
  const skipStrikeOnFlip = useCallback(
    (i: number) => brokenSeen.current !== brokenOn || scheduler.wasScheduled(i),
    [brokenOn, scheduler.wasScheduled],
  );
  const { onRestart, onStart } = useChordStrikes({
    index: idx,
    notes: nowNotes,
    isPlaying: pa.isPlaying,
    strike: strikeNotes,
    restart: pa.restart,
    skipStrike: skipStrikeOnFlip,
  });
  // After useChordStrikes' effects, so they still see the old value on the flip's commit.
  useEffect(() => { brokenSeen.current = brokenOn; }, [brokenOn]);

  // Sound the player's own MIDI notes through the sampler (when Sound is on).
  useEffect(
    () =>
      midi.onNote((ev) => {
        if (ev.type === "off") {
          piano.keys.release(ev.note, MIDI_SOURCE);
          return;
        }
        if (!sound) return;
        piano.prime();
        piano.keys.press(ev.note, MIDI_SOURCE);
      }),
    [midi.onNote, sound, piano.prime, piano.keys],
  );

  // Audible count-in: a click on each pre-roll beat (accent the first).
  const countInFirst = useRef(false);
  useEffect(() => {
    if (micOn) return; // the mic would hear (and score) the click
    if (pa.countingIn && pa.countdown > 0) {
      const isFirst = !countInFirst.current;
      countInFirst.current = true;
      piano.click(isFirst);
    } else if (!pa.countingIn) {
      countInFirst.current = false;
    }
  }, [pa.countingIn, pa.countdown, piano.click, micOn]);

  useMetronome({
    enabled: metronomeOn && !micOn,
    playing: pa.isPlaying,
    timed: pa.timed,
    beatTimes: metronomeBeats,
    chordStarts: chordStarts,
    beatsPerBar,
    bpm: pa.bpm,
    getCurrentTime: pa.getCurrentTime,
    speed: pa.speed,
    restartKey: perChord,
  });

  const canHarder = !song.lockVoicing && voicing !== "full";
  const replay = useCallback(() => { requestPlay(); }, [requestPlay]);
  const replaySlower = useCallback(() => {
    pa.setSpeed(pa.speed > 0.75 ? 0.75 : pa.speed > 0.5 ? 0.5 : 0.25);
    requestPlay();
  }, [pa, requestPlay]);
  const tryHarder = useCallback(() => {
    setVoicing((v) => HARDER_VOICING[v]);
    requestPlay();
  }, [requestPlay]);

  const setTransposeBy = useCallback(
    (delta: number) => setTranspose((t) => Math.max(-MAX_TRANSPOSE, Math.min(MAX_TRANSPOSE, t + delta))),
    [],
  );

  const manualLyrics = !pa.timed && song.lyricLines && song.lyricLines.length ? song.lyricLines : null;
  const hasLyrics = (!!timeline && timeline.lyrics.length > 0) || !!manualLyrics;
  const lyricFor = useCallback(
    (i: number) => {
      if (timeline && timeline.lyrics.length) return lyricSliceAt(timeline, i);
      if (manualLyrics) {
        const k = lineIndexAt(manualLyrics, i);
        return k >= 0 ? manualLyrics[k].text : undefined;
      }
      return undefined;
    },
    [timeline, manualLyrics],
  );
  const manualLineIdx = manualLyrics ? Math.max(0, lineIndexAt(manualLyrics, chordIdx)) : 0;
  const lyricsBlock = !has("lyrics") ? null : timeline && timeline.lyrics.length > 0 ? (
    <LyricsPanel lines={timeline.lyrics} activeIndex={pa.lyricIndex} />
  ) : manualLyrics ? (
    <LyricsPanel lines={manualLyrics.map((l) => ({ time: l.at, text: l.text }))} activeIndex={manualLineIdx} />
  ) : null;

  useEffect(() => { piano.setVolume(volume); }, [volume, piano.setVolume]);

  // Space / arrows step (unless a control or the completion card owns the key).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (pa.ended) return;
      // A focused control that already handled the key (a playable key div =
      // role="button", the Knob slider - both call preventDefault) must not also
      // step the song. Real button/input tags are skipped below as before.
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "BUTTON") return;
      if (e.code === "Space") { e.preventDefault(); goNext(); }
      else if (e.code === "ArrowRight") goNext();
      else if (e.code === "ArrowLeft") goPrev();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goNext, goPrev, pa.ended]);

  const onCopyLink = useCallback(() => {
    if (!shareUrl) return;
    navigator.clipboard?.writeText(shareUrl).then(
      () => { setCopied(true); window.setTimeout(() => setCopied(false), 1600); },
      () => { /* clipboard blocked - the URL is already in the address bar */ },
    );
  }, [shareUrl]);

  const curChord = pa.timed && timeline ? timeline.chords[idx] : undefined;
  const upcoming = pa.timed && timeline ? timeline.chords[idx + 1] : undefined;

  // Same destinations, labels and icons as Home and Lessons.
  const rail = (
    <ModuleCard name="Menu">
      <NavRailList />
    </ModuleCard>
  );
  const tabbar = <NavTabs />;

  const transport = (
    <TransportPill
      isPlaying={pa.isPlaying || waitingForSound}
      onToggle={onTransportToggle}
      songName={song.title}
      getCurrentTime={pa.timed ? pa.getCurrentTime : undefined}
      canPlay={pa.canPlay}
    />
  );

  if (!cur || !nextStep) {
    return (
      <AppShell transport={transport} rail={rail} tabbar={tabbar}>
        <div className="v2-play" data-theme="dark">
          <p className="v2-play-empty">This song has no readable chords.</p>
        </div>
      </AppShell>
    );
  }

  const effView = kbdView;
  const handSize = compact ? "sm" : "md";
  // A small keyboard's full view shows only its own span, so each lit note moves
  // by octaves into that span, where the player can reach it.
  const span = KEY_RANGES[keyCount];
  const inSpan = (ns: VoicedNote[]): VoicedNote[] => (smallKeys ? foldVoiced(ns, span.start, span.end) : ns);
  const playedInSpan = smallKeys ? new Set([...playedNotes].map((n) => foldInto(n, span.start, span.end))) : playedNotes;
  const dockHint = waitingForSound
    ? "Loading sound..."
    : soundError
      ? "Couldn't load the piano sound. Check your connection and press Play again, or turn Sound off in More."
      : pa.timed
        ? "Play follows the song. Space or the arrows step; tap a chord to jump."
        : !pa.canPlay
          ? "Tap a tempo in More to enable Play - or use Space and the arrows to step through."
          : brokenOn
            ? "Play auto-advances. Space steps one note; tap a chord to jump there."
            : "Play auto-advances. Space steps; tap a chord or a pad to jump and hear it.";

  return (
    <AppShell transport={transport} rail={rail} tabbar={tabbar}>
      <div className="v2-play" data-theme="dark" data-reveal-glow={intro.glowStage ?? undefined}>
        <p className="v2-sr-only" aria-live="polite">{intro.announce}</p>
        {/* Stage header: song + the single `...` into every advanced control. */}
        <div className="v2-play-head">
          <div className="v2-play-song">
            <span className="v2-play-title">{song.title}</span>
            <span className="v2-play-artist">{song.artist}</span>
          </div>
          {/* The book icon is part of the always-shown base: it is never gated by the intro reveal. */}
          <TheoryButton to={theoryPath()} className="th-book-btn" />
          <button
            type="button"
            className="v2-icon-btn"
            aria-haspopup="dialog"
            aria-expanded={panelOpen}
            aria-label="More options"
            onClick={() => setPanelOpen(true)}
          >
            <DotsIcon />
          </button>
        </div>
        {VERSION_PICKER && onSwap && song.versions && has("more") ? <VersionPicker song={song} onSwap={onSwap} /> : null}

        {pa.countingIn ? (
          <div className="v2-countin" aria-live="assertive" aria-label={`Starting in ${pa.countdown}`}>
            <span className="v2-countin-num">{pa.countdown}</span>
          </div>
        ) : null}

        {allChordsOn ? (
          <>
            <div className="v2-play-gridhead">
              <span className="v2-play-gridtitle">All chords</span>
              <span className="t-mono">{activeCardNo} / {cardCount}</span>
            </div>
            <ChordStrip
              steps={stripSteps}
              activeIndex={chordIdx}
              onSelect={brokenOn ? goToChord : goTo}
              showLyrics={stripLyrics && hasLyrics}
              lyricFor={lyricFor}
              loop={pa.loop}
              grouped={!!figure}
              leftRange={leftRange}
              rightRange={rightRange}
            />
          </>
        ) : (
          <>
            <div className="v2-now" data-bare={!has("chord-name") || undefined}>
              {has("chord-name") ? (
                <ChordLabel now={shown} index={chordIdx} count={chordCount} part={partAt(song.parts, chordIdx)} showInversion={!figure && !brokenOn && voicing !== "beginner"} />
              ) : null}
              <BarStaff steps={steps} perChord={perChord} grouped={!!figure} activeStep={idx} fingering={fingering} onSelect={goTo} loop={pa.loop} onGuide={onGuide} />
              {has("chord-name") ? (
                <div className="v2-now-side">
                  {song.capoNote ? <span className="v2-capo">{song.capoNote}</span> : null}
                  <div className="v2-next" aria-label={`Next chord: ${nextChordName}`}>
                    <span className="v2-next-label t-mono">Next</span>
                    <span className="v2-next-name">{prettify(nextChordName ?? nextStep.name)}</span>
                  </div>
                  {pa.timed && curChord && upcoming ? (
                    <NextChordCue start={curChord.start} nextStart={upcoming.start} playing={pa.isPlaying} getCurrentTime={pa.getCurrentTime} />
                  ) : null}
                </div>
              ) : null}
            </div>

            {compact ? null : lyricsBlock}

            {effView === "full" ? (
              <div className="v2-keys is-full">
                <FullKeyboard
                  startNote={span.start}
                  endNote={span.end}
                  leftNow={inSpan(shown.left)}
                  rightNow={inSpan(shown.right)}
                  leftNext={inSpan(nextStep.left)}
                  rightNext={inSpan(nextStep.right)}
                  leftHeld={shown.heldLeft && inSpan(shown.heldLeft)}
                  rightHeld={shown.heldRight && inSpan(shown.heldRight)}
                  playedNotes={playedInSpan}
                  size={compact ? "xs" : "sm"}
                  showFingering={fingering}
                />
              </div>
            ) : (
              <div className="v2-keys">
                <div className="v2-hand">
                  <div className="v2-hand-tag is-left">
                    <span className="v2-hand-mark"><svg viewBox="0 0 12 12"><rect x="2" y="2" width="8" height="8" fill="currentColor" /></svg></span>
                    <span>Left hand</span>
                  </div>
                  <HandScroll notesKey={`${compact}:${shown.left.map((n) => n.note).join()}:${nextStep.left.map((n) => n.note).join()}`}>
                    <Keyboard hand="left" startNote={leftRange.start} endNote={leftRange.end} nowNotes={shown.left} nextNotes={nextStep.left} heldNotes={shown.heldLeft} size={handSize} showFingering={fingering} onPressNote={sound ? pressNote : undefined} onReleaseNote={sound ? releaseNote : undefined} playedNotes={playedNotes} />
                  </HandScroll>
                </div>
                <div className="v2-hand">
                  <div className="v2-hand-tag is-right">
                    <span className="v2-hand-mark"><svg viewBox="0 0 12 12"><path d="M6 10 L2 3 L10 3 Z" fill="currentColor" /></svg></span>
                    <span>Right hand</span>
                  </div>
                  <HandScroll notesKey={`${compact}:${shown.right.map((n) => n.note).join()}:${nextStep.right.map((n) => n.note).join()}`}>
                    <Keyboard hand="right" startNote={rightRange.start} endNote={rightRange.end} nowNotes={shown.right} nextNotes={nextStep.right} heldNotes={shown.heldRight} size={handSize} showFingering={fingering} onPressNote={sound ? pressNote : undefined} onReleaseNote={sound ? releaseNote : undefined} playedNotes={playedNotes} />
                  </HandScroll>
                </div>
              </div>
            )}

            {/* On a phone the words go under the keys, so the keys stay on the first screen. */}
            {compact ? lyricsBlock : null}

            {has("pads") ? <SmartChordRow pads={pads} currentChordSymbol={shown.name} onPlayPad={onPlayPad} /> : null}
          </>
        )}

        {showCoach && !allChordsOn && shows("stepper") ? (
          <div className="v2-coach">
            <span>Press <kbd>Space</kbd> or the <kbd>&larr;</kbd> <kbd>&rarr;</kbd> arrows for the next {brokenOn ? "note" : "chord"}. Tap a chord or a pad to jump.</span>
            <button type="button" className="v2-text-btn" onClick={dismissCoach}>Got it</button>
          </div>
        ) : null}

        {/* The coach card says the same thing; show the hint only when it adds something. */}
        {(shows("stepper") && !(showCoach && !allChordsOn)) || soundError || waitingForSound ? (
          <p className="v2-play-hint" aria-live="polite" data-error={soundError || undefined}>{dockHint}</p>
        ) : null}

        {shows("stepper") ? (
          <div className="v2-stepper">
            <span className="v2-stepper-pos t-mono">
              {/* The grid counts cards (a figure song's harmonies), so its stepper does too. */}
              {allChordsOn ? `${activeCardNo} / ${cardCount}` : chordCount ? `${chordIdx + 1} / ${chordCount}` : ""}
            </span>
            <div className="v2-stepper-btns">
              <button type="button" className="v2-round-btn" onClick={goPrev} aria-label={brokenOn ? "Previous note" : "Previous chord"}><PrevIcon /></button>
              <button type="button" className="v2-round-btn" onClick={goNext} aria-label={brokenOn ? "Next note" : "Next chord"}><NextIcon /></button>
            </div>
            {pa.timed ? (
              <div className="v2-stepper-restart">
                <button type="button" className="v2-text-btn" onClick={onStart}>Start</button>
                <button type="button" className="v2-text-btn" onClick={onRestart}>Restart</button>
              </div>
            ) : null}
          </div>
        ) : null}

        {panelOpen ? (
          <PlayAdvancedPanel
            pa={pa}
            onClose={() => setPanelOpen(false)}
            voicing={voicing}
            setVoicing={setVoicing}
            voicingLocked={disabledVoicings}
            figure={!!figure}
            transpose={transpose}
            setTransposeBy={setTransposeBy}
            onEasyKey={() => setTranspose(easiestShift(chordSymbols))}
            keyReadout={keyLabel(chordSymbols, transpose)}
            keyboardView={kbdView}
            setKeyboardView={setKeyboardView}
            keyCount={keyCount}
            setKeyCount={setKeyCount}
            sound={sound}
            onSound={onSound}
            instrument={piano.instrument}
            setInstrument={piano.setInstrument}
            instrumentOptions={INSTRUMENT_OPTIONS as readonly { value: InstrumentId; label: string }[]}
            instrumentLoading={!!piano.loadingInstrument}
            volume={volume}
            setVolume={setVolume}
            metronome={metronomeOn}
            setMetronome={setMetronome}
            countInEnabled={pa.countInEnabled}
            setCountInEnabled={pa.setCountInEnabled}
            fingering={fingering}
            setFingering={setFingering}
            canBroken={canBroken}
            broken={brokenOn}
            setBroken={setBrokenPref}
            brokenBlockedReason={judging ? BROKEN_JUDGING_COPY : null}
            canMelodyOnly={accompanies}
            melodyOnly={melodyOnlyOn}
            setMelodyOnly={setMelodyOnly}
            allChords={allChordsOn}
            setAllChords={setAllChords}
            hasLyrics={hasLyrics}
            stripLyrics={stripLyrics}
            setStripLyrics={setStripLyrics}
            lyricsBlockedReason={song.source === "youtube" ? "Lyrics aren't shown for songs brought in from YouTube." : null}
            midiSupported={midi.status !== "unsupported"}
            midiConnected={midi.status === "ready"}
            midiRequesting={midi.status === "requesting"}
            onMidiToggle={onMidiToggle}
            midiReadout={midiReadout}
            micSupported={mic.status !== "unsupported"}
            micOn={micOn}
            micRequesting={mic.status === "requesting"}
            onMicToggle={onMicToggle}
            micReadout={micReadout}
            onCopyLink={shareUrl ? onCopyLink : undefined}
            copied={copied}
            shows={shows}
            glow={intro.glowPanel}
            intro={{
              showAll: intro.showAll,
              complete: intro.complete,
              started: intro.started,
              setShowAll: intro.setShowAll,
              restart: restartIntro,
            }}
          />
        ) : null}

        {pa.ended ? (
          <div className="v2-done" role="dialog" aria-modal="true" aria-labelledby="v2-done-title">
            <div className="v2-done-card">
              <p className="v2-done-title" id="v2-done-title">You played it through</p>
              <p className="v2-done-sub">{song.title}, start to finish. Nice.</p>
              <div className="v2-done-actions">
                <button type="button" className="v2-done-primary" onClick={replay} autoFocus>Play again</button>
                {pa.speed > 0.25 && has("speed") ? <button type="button" className="v2-text-btn" onClick={replaySlower}>Slower</button> : null}
                {canHarder && has("more") ? <button type="button" className="v2-text-btn" onClick={tryHarder}>Try the {HARDER_VOICING[voicing]} voicing</button> : null}
              </div>
              <button type="button" className="v2-done-stay" onClick={pa.dismissEnd}>Stay here</button>
            </div>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
