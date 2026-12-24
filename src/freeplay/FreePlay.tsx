// Free play: a screen with no song. Whatever is played (a MIDI keyboard, the
// on-screen keys, or computer keys) shows lit on the keys, on a grand staff, and
// named as a chord. Nothing is scored or marked right or wrong. The notes held
// live in src/freeplay/held.ts, one state every input writes into; the name comes
// from nameChord (src/music/chord-name.ts); sound goes through useHeroSound, which
// unlocks audio on the first press and queues the notes played before that.
//
// Framed like Theory: AppShell, the Home bar and the phone tab bar with no tab
// current. Its own lazy chunk (App.tsx); no /api use, so no PUBLIC_ONLY gate.

import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import { keys } from "../audio/engine.ts";
import { SUSTAIN_OPTIONS } from "../audio/sustain.ts";
import { useSustain } from "../audio/usePiano.ts";
import { ChordLabel } from "../components/ChordLabel.tsx";
import { FullKeyboard } from "../components/FullKeyboard.tsx";
import { PageBrand } from "../components/PageBrand.tsx";
import { midiForCode, noteName, shouldHandleKey, WIDE_RANGE } from "../hero/keys.ts";
import { useHeroSound } from "../hero/useHeroSound.ts";
import { useMidiConnect } from "../midi/useMidiConnect.ts";
import { nameChord, type ChordName } from "../music/chord-name.ts";
import { KEY_RANGES } from "../music/hand-ranges.ts";
import { prettify } from "../music/notes.ts";
import type { VoicedStep } from "../music/types.ts";
import { AppShell } from "../v2/AppShell.tsx";
import { NavTabs } from "../v2/NavTabs.tsx";
import { Segmented } from "../v2/Segmented.tsx";
import "../styles/free-play.css";
import { FREE_PLAY_COPY as COPY } from "./copy.ts";
import { EMPTY_HELD, press, release, releaseAll, splitHands, type HeldSource, type HeldState } from "./held.ts";
import { FreePlayStaff } from "./FreePlayStaff.tsx";
import { keyLabels } from "./staff-notes.ts";
import { usePageTitle } from "../page-title.ts";

type Action =
  | { type: "press"; note: string; source: HeldSource }
  | { type: "release"; note: string; source: HeldSource }
  | { type: "releaseAll"; source: HeldSource };

function reduce(state: HeldState, a: Action): HeldState {
  if (a.type === "press") return press(state, a.note, a.source);
  if (a.type === "release") return release(state, a.note, a.source);
  return releaseAll(state, a.source);
}

/** Phones draw two octaves (C3-C5); everything wider draws C2-C7 (the 61-key span). */
const PHONE_QUERY = "(max-width: 760px)";
const PHONE_RANGE = { start: "C3", end: "C5" };
const WIDE_KEYS = KEY_RANGES["61"];
/** A white key's width in px at each size, times the 36 white keys of C2-C7. */
const MD_FITS = 36 * 34;

function useMatch(query: string): boolean {
  const [on, setOn] = useState(() => typeof window !== "undefined" && window.matchMedia?.(query).matches === true);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const update = () => setOn(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [query]);
  return on;
}

function useWidth(ref: React.RefObject<HTMLElement>): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

const isField = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/** The big label and the plain line under it, for whatever nameChord found. */
function labelFor(name: ChordName): { big: string; line: string } {
  switch (name.kind) {
    case "chord":
      return { big: name.symbol, line: name.name };
    case "interval":
      return { big: name.notes.join(" + "), line: name.name };
    case "note":
      return { big: name.note, line: COPY.oneNote };
    case "notes":
      return { big: name.notes.join(" "), line: COPY.noName };
  }
}

export function FreePlay() {
  usePageTitle("Free play");
  const { midi, view, connectClick } = useMidiConnect();
  const sound = useHeroSound();
  const { warm } = sound;
  const [sustain, setSustain] = useSustain();
  const [state, dispatch] = useReducer(reduce, EMPTY_HELD);
  const phone = useMatch(PHONE_QUERY);
  const keysRef = useRef<HTMLDivElement>(null);
  const keysWidth = useWidth(keysRef);

  // `sound` changes when the sampler finishes loading; reading it through a ref keeps
  // `down` stable, so the listeners below are not torn down (and held keys released)
  // in the middle of a chord.
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const down = useCallback((note: string, source: HeldSource) => {
    dispatch({ type: "press", note, source });
    soundRef.current.press(note, source);
  }, []);
  const up = useCallback((note: string, source: HeldSource) => {
    dispatch({ type: "release", note, source });
    soundRef.current.release(note, source);
  }, []);

  // MIDI keyboard.
  const { onNote, activeId } = midi;
  useEffect(
    () =>
      onNote((ev) => {
        if (ev.type === "on") down(ev.note, "midi");
        else up(ev.note, "midi");
      }),
    [onNote, down, up],
  );
  // An unplugged keyboard cannot send its note-offs.
  useEffect(() => {
    if (activeId === null) dispatch({ type: "releaseAll", source: "midi" });
  }, [activeId]);

  // Computer keys, as on Home's hero (src/hero/keys.ts). A held code remembers its
  // note, so a release lands whatever happened in between; leaving the window lets go.
  useEffect(() => {
    const held = new Map<string, string>();
    const keyDown = (e: KeyboardEvent) => {
      const ok = shouldHandleKey({
        code: e.code,
        repeat: e.repeat,
        altKey: e.altKey,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        targetIsField: isField(e.target),
      });
      if (!ok) return;
      const m = midiForCode(e.code, WIDE_RANGE);
      if (m === null || held.has(e.code)) return;
      const note = noteName(m);
      held.set(e.code, note);
      down(note, "keys");
    };
    const keyUp = (e: KeyboardEvent) => {
      const note = held.get(e.code);
      if (note === undefined) return;
      held.delete(e.code);
      up(note, "keys");
    };
    const blur = () => {
      held.clear();
      for (const source of ["keys", "pointer"] as const) {
        dispatch({ type: "releaseAll", source });
        keys.releaseAll(source);
      }
    };
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", blur);
    return () => {
      blur();
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", blur);
    };
  }, [down, up]);

  const chord = useMemo(() => nameChord([...state.shown]), [state.shown]);
  const { left, right } = useMemo(() => splitHands(state.held), [state.held]);
  const labels = useMemo(() => keyLabels(state.shown, state.held, chord), [state.shown, state.held, chord]);
  const step: VoicedStep | null = useMemo(() => {
    if (!chord) return null;
    return { name: labelFor(chord).big, inversion: null, left: [], right: [], unparseable: false };
  }, [chord]);
  const line = chord ? labelFor(chord).line : "";

  const range = phone ? PHONE_RANGE : WIDE_KEYS;
  const size = phone ? "sm" : keysWidth >= MD_FITS ? "md" : "sm";
  const connected = view.line === "connected";

  const onConnect = () => {
    warm();
    connectClick();
  };

  return (
    <AppShell tabbar={<NavTabs />}>
      <div className="fp-page" data-theme="dark">
        <header className="v2-home-bar">
          <PageBrand />
        </header>

        <div className="fp-head">
          <h1 className="fp-title">{COPY.title}</h1>
          <p className="fp-line" aria-live="polite">
            {connected ? COPY.connected : COPY.invite}
          </p>
          {view.showButton && (
            <button type="button" className="v2-hero-midi fp-connect" onClick={onConnect} disabled={view.busy}>
              {view.busy ? COPY.connecting : COPY.connect}
            </button>
          )}
          {view.note && (
            <p className="v2-hero-note fp-note" role="status">
              {view.note === "blocked" ? COPY.blocked : COPY.noKeyboard}
            </p>
          )}
        </div>

        <section className={state.dimmed ? "fp-stage is-dimmed" : "fp-stage"} aria-label={COPY.nameLabel}>
          <div className="fp-name" aria-live="polite">
            {step ? (
              <>
                <ChordLabel now={step} index={0} count={0} showInversion={false} />
                <p className="fp-name-line">{prettify(line)}</p>
                {state.dimmed && <p className="fp-last">{COPY.lastPlayed}</p>}
              </>
            ) : null}
          </div>
          <div className="fp-staff-wrap">
            <FreePlayStaff notes={state.shown} chord={chord} dimmed={state.dimmed} />
          </div>
        </section>

        <div className="fp-keys" ref={keysRef} role="group" aria-label={COPY.keysLabel}>
          <FullKeyboard
            startNote={range.start}
            endNote={range.end}
            leftNow={left}
            rightNow={right}
            leftNext={[]}
            rightNext={[]}
            size={size}
            ghostOutsideHands={false}
            keyLabels={labels}
            onPressNote={(note) => down(note, "pointer")}
            onReleaseNote={(note) => up(note, "pointer")}
          />
        </div>
        {!connected && <p className="fp-ways">{COPY.ways}</p>}
        <div className="fp-sustain">
          <span className="fp-sustain-label">{COPY.sustain}</span>
          <Segmented label={COPY.sustain} segments={SUSTAIN_OPTIONS} value={sustain} onChange={setSustain} />
        </div>
      </div>
    </AppShell>
  );
}
