// Thin React wrapper over the imperative engine. Keeps the same surface the old
// useChordPiano exposed (prime / ready / playChord / playNote) so PlayView's call
// sites change minimally, plus instrument switching for the picker and a
// setVolume that reaches the sampler.

import { useCallback, useEffect, useState } from "react";
import { unlock } from "./context.ts";
import {
  click,
  getSustain,
  isReady,
  keys,
  playChord,
  playNote,
  setInstrument as engineSetInstrument,
  setSustain as engineSetSustain,
  setVolume,
  stopAll,
  type PlayNoteOptions,
} from "./engine.ts";
import { DEFAULT_INSTRUMENT, INSTRUMENTS, type InstrumentId } from "./instruments.ts";
import type { HeldKeys, Sustain } from "./sustain.ts";

const STORE_KEY = "alight:instrument";

function savedInstrument(): InstrumentId {
  try {
    const saved = localStorage.getItem(STORE_KEY);
    if (saved && saved in INSTRUMENTS) return saved as InstrumentId;
  } catch {
    /* storage disabled */
  }
  return DEFAULT_INSTRUMENT;
}

export interface Piano {
  /** Create + load the selected instrument. Safe to call repeatedly; must originate from a gesture. */
  prime: () => void;
  /** True once an instrument is loaded and playback will actually be heard. */
  ready: boolean;
  /**
   * True when the last prime/instrument load rejected (e.g. samples couldn't be
   * fetched offline). Lets a caller surface a real error instead of spinning on
   * `ready` forever (V1 review 3.2). Cleared when a fresh prime starts.
   */
  loadError: boolean;
  /** Strike a chord; `manual` gives a fixed release, else legato to the next chord. */
  playChord: (notes: string[], opts?: { manual?: boolean }) => void;
  /** Strike a single note (rings alongside); `melody` softens it, `time` and `duration` schedule it. */
  playNote: (note: string, opts?: PlayNoteOptions) => void;
  /** The keys a person plays: press and release, so a note can stop with its key. */
  keys: HeldKeys;
  /** A metronome / count-in click; `accent` marks the downbeat, `time` an absolute ctx time. */
  click: (accent?: boolean, time?: number) => void;
  /** Create + resume the AudioContext without loading samples - for the metronome / count-in when Sound is off. */
  arm: () => void;
  /** Master volume, 0..1. */
  setVolume: (v: number) => void;
  /** The currently selected instrument. */
  instrument: InstrumentId;
  /** Switch instruments; the old one keeps playing until the new one is ready. */
  setInstrument: (id: InstrumentId) => void;
  /** The instrument currently loading (for a picker spinner), or null. */
  loadingInstrument: InstrumentId | null;
}

/**
 * `use` "grand" (the default) always plays the grand piano. "chosen" plays the
 * instrument picked in a song: only Songs shows that choice, so only Songs uses it.
 */
export function usePiano(use: "grand" | "chosen" = "grand"): Piano {
  // Seed from engine truth so a hook mounted after the instrument is already
  // loaded (e.g. the landing's Beat 2 after Beat 1 primed the grand) knows it.
  const [instrument, setInstr] = useState<InstrumentId>(() => (use === "chosen" ? savedInstrument() : DEFAULT_INSTRUMENT));
  const [ready, setReady] = useState(() => isReady(instrument));
  const [loadingInstrument, setLoadingInstrument] = useState<InstrumentId | null>(null);
  const [loadError, setLoadError] = useState(false);

  // The engine is shared, and the last view may have left another instrument
  // current. When this view's own is already loaded nothing primes it, so it is
  // made current here.
  useEffect(() => {
    if (isReady(instrument)) void engineSetInstrument(instrument);
  }, [instrument]);

  // Load + make-current the selected instrument (engineSetInstrument keeps the
  // previous one playing until the new one is ready, so there's no silent gap).
  const prime = useCallback(() => {
    setLoadError(false);
    setLoadingInstrument(isReady(instrument) ? null : instrument);
    engineSetInstrument(instrument)
      .then(() => {
        setReady(true);
        setLoadingInstrument(null);
      })
      .catch(() => {
        setLoadingInstrument(null);
        setLoadError(true);
      });
  }, [instrument]);

  const setInstrument = useCallback(
    (id: InstrumentId) => {
      if (id === instrument) return;
      setInstr(id); // reflect the choice immediately; the old one plays on until ready
      try {
        localStorage.setItem(STORE_KEY, id);
      } catch {
        /* storage disabled */
      }
      setLoadError(false);
      setLoadingInstrument(isReady(id) ? null : id);
      engineSetInstrument(id)
        .then(() => {
          setReady(true);
          setLoadingInstrument(null);
        })
        .catch(() => {
          setLoadingInstrument(null);
          setLoadError(true);
        });
    },
    [instrument],
  );

  // Keep the singleton context alive across view switches (instant on return);
  // just silence anything ringing when this view unmounts.
  useEffect(() => stopAll, []);

  return {
    prime,
    ready,
    loadError,
    playChord,
    playNote,
    keys,
    click,
    arm: unlock,
    setVolume,
    instrument,
    setInstrument,
    loadingInstrument,
  };
}

/** How long the notes a person plays go on: one setting for the whole app, kept in the browser. */
export function useSustain(): [Sustain, (value: Sustain) => void] {
  const [value, setValue] = useState(getSustain);
  const set = useCallback((next: Sustain) => {
    engineSetSustain(next);
    setValue(next);
  }, []);
  return [value, set];
}
