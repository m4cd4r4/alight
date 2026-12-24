// The Play view's advanced panel - the single home for every control that is not
// the transport, the keys, or the smart-chord pads (DESIGN-LANGUAGE.md #8:
// progressive disclosure, everything advanced behind the `...`). Built from the
// primitive kit. Opened by the stage's "More" button; a slide-over with a real
// focus move + Escape + backdrop + return-focus (V1 review 5: the old practice
// panel let Tab walk out behind it).

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import type { InstrumentId } from "../audio/instruments.ts";
import { SUSTAIN_OPTIONS } from "../audio/sustain.ts";
import { useSustain } from "../audio/usePiano.ts";
import { KEY_COUNTS, type KeyCount } from "../music/hand-ranges.ts";
import type { PlayAlong } from "../play/usePlayAlong.ts";
import type { Voicing } from "../music/types.ts";
import { Knob } from "./Knob.tsx";
import { PillSelect, type PillOption } from "./PillSelect.tsx";
import { Segmented } from "./Segmented.tsx";
import { MIC_COPY } from "../mic/copy.ts";
import type { Feature } from "./reveal.ts";
import { REVEAL_COPY } from "./reveal-copy.ts";

const VOICINGS = [
  { value: "beginner" as Voicing, label: "Beginner" },
  { value: "simple" as Voicing, label: "Simple" },
  { value: "full" as Voicing, label: "Full" },
];
const SPEEDS = [
  { value: "0.25", label: "0.25x" },
  { value: "0.5", label: "0.5x" },
  { value: "0.75", label: "0.75x" },
  { value: "1", label: "1x" },
];
const KBD_VIEWS = [
  { value: "hands" as const, label: "Hands" },
  { value: "full" as const, label: "Full" },
];
const KEY_OPTIONS = KEY_COUNTS.map((v) => ({ value: v, label: `${v} keys` }));

function Toggle({
  checked,
  onChange,
  disabled,
  title,
  glow,
  children,
}: {
  checked: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
  title?: string;
  /** Play the intro's one-off highlight on this switch. */
  glow?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="v2-toggle"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      title={title}
      data-reveal-new={glow || undefined}
      onClick={() => onChange(!checked)}
    >
      <span className="v2-toggle-track" data-on={checked || undefined} aria-hidden="true">
        <span className="v2-toggle-thumb" />
      </span>
      <span className="v2-toggle-label">{children}</span>
    </button>
  );
}

export interface PlayAdvancedPanelProps {
  pa: PlayAlong;
  onClose: () => void;

  // Voicing (hidden when the song fixes it - figure / lockVoicing).
  voicing: Voicing;
  setVoicing: (v: Voicing) => void;
  voicingLocked: boolean;

  // Key / transpose (hidden for figure songs).
  figure: boolean;
  transpose: number;
  setTransposeBy: (delta: number) => void;
  onEasyKey: () => void;
  keyReadout: string;

  // Keyboard layout.
  keyboardView: "hands" | "full";
  setKeyboardView: (v: "hands" | "full") => void;
  keyCount: KeyCount;
  setKeyCount: (v: KeyCount) => void;

  // Sound.
  sound: boolean;
  onSound: (on: boolean) => void;
  instrument: InstrumentId;
  setInstrument: (id: InstrumentId) => void;
  instrumentOptions: readonly PillOption<InstrumentId>[];
  instrumentLoading: boolean;
  volume: number;
  setVolume: (v: number) => void;

  // Metronome / count-in.
  metronome: boolean;
  setMetronome: (on: boolean) => void;
  countInEnabled: boolean;
  setCountInEnabled: (on: boolean) => void;

  // Display.
  fingering: boolean;
  setFingering: (on: boolean) => void;
  /** A stepped chord song can play each chord as single notes (hidden for melodies and recording-timed songs). */
  canBroken: boolean;
  /** Whether broken chords is playing right now (false while the mic or MIDI judges). */
  broken: boolean;
  setBroken: (on: boolean) => void;
  /** Why the toggle is disabled right now, or null. */
  brokenBlockedReason: string | null;
  /** The song is a melody that gets left-hand chords; offer to turn them off. */
  canMelodyOnly: boolean;
  melodyOnly: boolean;
  setMelodyOnly: (on: boolean) => void;
  allChords: boolean;
  setAllChords: (on: boolean) => void;
  hasLyrics: boolean;
  stripLyrics: boolean;
  setStripLyrics: (on: boolean) => void;
  lyricsBlockedReason: string | null;

  // MIDI (omitted when unsupported).
  midiSupported: boolean;
  midiConnected: boolean;
  midiRequesting: boolean;
  onMidiToggle: (on: boolean) => void;
  midiReadout: string | null;

  // Mic (acoustic piano). Shown disabled, with a reason, when unsupported.
  micSupported: boolean;
  micOn: boolean;
  micRequesting: boolean;
  onMicToggle: (on: boolean) => void;
  micReadout: string | null;

  // Share.
  onCopyLink?: () => void;
  copied?: boolean;

  // Intro to the app (reveal.ts): which controls show yet, which one is new, and the switch.
  shows: (f: Feature) => boolean;
  glow: Feature | null;
  intro: {
    showAll: boolean;
    /** Everything is revealed already: only the reset is offered. */
    complete: boolean;
    /** Something shows, so there is an intro to start again. */
    started: boolean;
    setShowAll: (on: boolean) => void;
    restart: () => void;
  };
}

export function PlayAdvancedPanel(props: PlayAdvancedPanelProps) {
  const { pa, shows, intro } = props;
  const [sustain, setSustain] = useSustain();
  // The intro's one-off highlight goes on the newly revealed feature's controls.
  const g = (f: Feature) => (props.glow === f ? true : undefined);
  const panelRef = useRef<HTMLDivElement | null>(null);

  // Move focus into the panel on open, restore it to whatever opened the panel
  // on close, keep Tab inside, and close on Escape.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>(
      'button, [href], input, select, [tabindex]:not([tabindex="-1"])',
    );
    first?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        props.onClose();
        return;
      }
      if (e.key !== "Tab" || !panel) return;
      const focusable = panel.querySelectorAll<HTMLElement>(
        'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const firstEl = focusable[0];
      const lastEl = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <div className="v2-panel-backdrop" onClick={props.onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        className="v2-panel"
        role="dialog"
        aria-modal="true"
        aria-label="More options"
      >
        <header className="v2-panel-head">
          <span className="v2-panel-title">More</span>
          <button type="button" className="v2-panel-close" onClick={props.onClose}>
            {/* A cross as well as the word, so a child who cannot read yet sees the way out. */}
            <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">
              <path d="M2 2 L10 10 M10 2 L2 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
            </svg>
            Done
          </button>
        </header>

        <div className="v2-panel-body">
          {!props.voicingLocked && shows("more") ? (
            <div className="v2-panel-row" data-reveal-new={g("more")}>
              <span className="v2-panel-label">Voicing</span>
              <Segmented label="Voicing" segments={VOICINGS} value={props.voicing} onChange={props.setVoicing} />
            </div>
          ) : null}

          {shows("speed") ? (
            <div className="v2-panel-row" data-reveal-new={g("speed")}>
              <span className="v2-panel-label">Speed</span>
              <Segmented
                label="Speed"
                segments={SPEEDS}
                value={String(pa.speed)}
                onChange={(v) => pa.setSpeed(Number(v))}
              />
            </div>
          ) : null}

          {!props.figure && shows("more") ? (
            <div className="v2-panel-row" data-reveal-new={g("more")}>
              <span className="v2-panel-label">Key</span>
              <div className="v2-key-ctl">
                <button type="button" className="v2-step-btn" onClick={() => props.setTransposeBy(-1)} aria-label="Transpose down a semitone">-</button>
                <span className="v2-key-readout t-mono" aria-label="Current key">{props.keyReadout}</span>
                <button type="button" className="v2-step-btn" onClick={() => props.setTransposeBy(1)} aria-label="Transpose up a semitone">+</button>
                <button type="button" className="v2-text-btn" onClick={props.onEasyKey}>Easy key</button>
              </div>
            </div>
          ) : null}

          {shows("more") ? (
            <div className="v2-panel-row" data-reveal-new={g("more")}>
              <span className="v2-panel-label">Keyboard</span>
              <div className="v2-key-ctl">
                <Segmented label="Keyboard layout" segments={KBD_VIEWS} value={props.keyboardView} onChange={props.setKeyboardView} />
                {props.keyboardView === "full" || props.midiConnected ? (
                  <PillSelect label="Keys on your keyboard" options={KEY_OPTIONS} value={props.keyCount} onChange={props.setKeyCount} />
                ) : null}
              </div>
            </div>
          ) : null}

          {shows("beat") ? (
            <div className="v2-panel-row" data-reveal-new={g("beat")}>
              <span className="v2-panel-label">Tempo</span>
              <div className="v2-key-ctl">
                <button type="button" className="v2-text-btn" onClick={pa.tap}>Tap tempo</button>
                <span className="v2-key-readout t-mono">{pa.bpm > 0 ? `${pa.bpm} BPM` : "No tempo"}</span>
              </div>
            </div>
          ) : null}

          {props.sound && shows("sound-input") ? (
            <div className="v2-panel-row" data-reveal-new={g("sound-input")}>
              <span className="v2-panel-label">{props.instrumentLoading ? "Sound (loading...)" : "Sound"}</span>
              <PillSelect label="Instrument" options={props.instrumentOptions} value={props.instrument} onChange={props.setInstrument} />
            </div>
          ) : null}

          {props.sound && shows("sound-input") ? (
            <div className="v2-panel-row" data-reveal-new={g("sound-input")}>
              <span className="v2-panel-label">Volume</span>
              <Knob label="Volume" min={0} max={1} step={0.01} value={props.volume} onChange={props.setVolume} format={(v) => `${Math.round(v * 100)}`} />
            </div>
          ) : null}

          {props.sound && shows("sound-input") ? (
            <div className="v2-panel-row" data-reveal-new={g("sound-input")}>
              <span className="v2-panel-label">Sustain (your keys)</span>
              <PillSelect label="Sustain" options={SUSTAIN_OPTIONS} value={sustain} onChange={setSustain} />
            </div>
          ) : null}

          {shows("beat") ? (
            <div className="v2-panel-row" data-reveal-new={g("beat")}>
              <span className="v2-panel-label">Loop {pa.loop ? `${pa.loop.start + 1}-${pa.loop.end + 1}` : ""}</span>
              <div className="v2-key-ctl">
                <button type="button" className="v2-text-btn" onClick={pa.setLoopStart}>Set A</button>
                <button type="button" className="v2-text-btn" onClick={pa.setLoopEnd}>Set B</button>
                <button type="button" className="v2-text-btn" onClick={pa.clearLoop} disabled={!pa.loop}>Clear</button>
              </div>
            </div>
          ) : null}

          {shows("sound-input") || shows("all-chords") || shows("beat") || shows("more") || shows("broken") ? (
            <div className="v2-panel-toggles" role="group" aria-label="Sound and display options">
              {shows("sound-input") ? (
                <Toggle checked={props.sound} onChange={props.onSound} disabled={props.micOn} title={props.micOn ? MIC_COPY.soundOff : undefined} glow={g("sound-input")}>Sound</Toggle>
              ) : null}
              {shows("all-chords") ? (
                <Toggle checked={props.allChords} onChange={props.setAllChords} glow={g("all-chords")}>All chords</Toggle>
              ) : null}
              {/* Lyrics under the chords show in the All chords grid only. */}
              {props.allChords && props.hasLyrics ? (
                <Toggle checked={props.stripLyrics} onChange={props.setStripLyrics}>Lyrics</Toggle>
              ) : props.allChords && props.lyricsBlockedReason ? (
                <Toggle checked={false} onChange={() => {}} disabled title={props.lyricsBlockedReason}>Lyrics</Toggle>
              ) : null}
              {shows("beat") ? (
                <>
                  <Toggle checked={pa.countInEnabled} onChange={props.setCountInEnabled} glow={g("beat")}>Count-in</Toggle>
                  <Toggle checked={props.metronome} onChange={props.setMetronome} disabled={!pa.canPlay} glow={g("beat")}>Metronome</Toggle>
                </>
              ) : null}
              {shows("more") ? (
                <Toggle checked={props.fingering} onChange={props.setFingering} glow={g("more")}>Fingering</Toggle>
              ) : null}
              {props.canMelodyOnly && shows("more") ? (
                <Toggle checked={props.melodyOnly} onChange={props.setMelodyOnly} glow={g("more")}>Melody only</Toggle>
              ) : null}
              {props.canBroken && shows("broken") ? (
                <Toggle
                  checked={props.broken}
                  onChange={props.setBroken}
                  disabled={!!props.brokenBlockedReason}
                  title={props.brokenBlockedReason ?? undefined}
                  glow={g("broken")}
                >
                  Broken chords
                </Toggle>
              ) : null}
              {props.midiSupported && shows("sound-input") ? (
                <Toggle checked={props.midiConnected} onChange={props.onMidiToggle} disabled={props.midiRequesting} glow={g("sound-input")}>MIDI</Toggle>
              ) : null}
              {shows("sound-input") ? (
                <Toggle
                  checked={props.micOn}
                  onChange={props.onMicToggle}
                  disabled={!props.micSupported || props.micRequesting}
                  title={!props.micSupported ? MIC_COPY.unsupported : undefined}
                  glow={g("sound-input")}
                >
                  {MIC_COPY.toggle}
                </Toggle>
              ) : null}
            </div>
          ) : null}

          {props.midiReadout && shows("sound-input") ? <p className="v2-panel-note t-mono" aria-live="polite">{props.midiReadout}</p> : null}
          {props.micReadout ? <p className="v2-panel-note t-mono" aria-live="polite">{props.micReadout}</p> : null}
          {props.micOn ? <p className="v2-panel-note">{MIC_COPY.soundOff}</p> : null}
          {props.canBroken && shows("broken") && props.brokenBlockedReason ? <p className="v2-panel-note">{props.brokenBlockedReason}</p> : null}

          {props.onCopyLink && shows("more") ? (
            <div className="v2-panel-row" data-reveal-new={g("more")}>
              <span className="v2-panel-label">Share</span>
              <button type="button" className="v2-text-btn" onClick={props.onCopyLink}>
                {props.copied ? "Copied" : "Copy link"}
              </button>
            </div>
          ) : null}

          {/* Intro to the app: always here, so anyone can skip ahead or start over. */}
          <div className="v2-panel-row v2-panel-intro">
            <span className="v2-panel-label">{REVEAL_COPY.section}</span>
            <div className="v2-key-ctl">
              {/* Always here, and on whenever everything shows: off goes back to the intro. */}
              <Toggle
                checked={intro.showAll || intro.complete}
                onChange={(on) => (on || !intro.complete ? intro.setShowAll(on) : intro.restart())}
              >
                {REVEAL_COPY.showAll}
              </Toggle>
              {intro.started ? (
                <button type="button" className="v2-text-btn" onClick={intro.restart}>{REVEAL_COPY.restart}</button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
