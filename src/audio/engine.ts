// Imperative, React-free sampler engine. Loads instruments lazily (smplr is
// dynamically imported so it stays out of the initial bundle), caches one loaded
// instance per id so switching back is instant, and routes every instrument
// through the shared master gain + reverb in context.ts.
//
// Quality over the old constant-velocity, hard-cut playback:
//   - velocity from musical context (chord strike vs melody note vs user tap),
//   - legato: a chord rings until the next one (timed) or a fixed release
//     (manual), released with a small overlap instead of an instant stop,
//   - a touch of shared reverb per instrument.

import type { SplendidGrandPiano, Soundfont } from "smplr";
import { getGraph, hasGraph, setVolume, unlock } from "./context.ts";
import { DEFAULT_INSTRUMENT, GRAND_NOTES_TO_LOAD, INSTRUMENTS, STRIKE_VELOCITY, type InstrumentId } from "./instruments.ts";
import { createHeldKeys, readSustain, saveSustain, type Sustain } from "./sustain.ts";

const { chord: CHORD_VELOCITY, melody: MELODY_VELOCITY, note: NOTE_VELOCITY } = STRIKE_VELOCITY;

type Instrument = SplendidGrandPiano | Soundfont;
/** smplr's per-note stop handle, returned by start(): stop at an absolute ctx time. */
type StopVoice = (time?: number) => void;

const LOOKAHEAD = 0.02; // schedule onsets a hair ahead for a clean attack
const OVERLAP = 0.06; // release the old chord just after the new one starts
const MANUAL_RELEASE = 1.5; // manual-mode chords ring this long, retriggered on step

const loaded = new Map<InstrumentId, Instrument>();
const loading = new Map<InstrumentId, Promise<Instrument>>();
let current: InstrumentId = DEFAULT_INSTRUMENT;
/** Counts setInstrument calls, so only the newest one takes effect. */
let switches = 0;
let activeVoices: StopVoice[] = [];

// True when the browser can decode Ogg Vorbis. Safari (desktop and iOS) cannot,
// so it must be served the m4a samples instead - otherwise the grand piano
// fetches ogg, fails to decode, and plays completely silently while the clock
// still runs (the "presses Play, hears nothing" bug on iOS). Computed once.
let oggOk: boolean | null = null;
function canPlayOgg(): boolean {
  if (oggOk !== null) return oggOk;
  try {
    oggOk = document.createElement("audio").canPlayType('audio/ogg; codecs="vorbis"') !== "";
  } catch {
    oggOk = false;
  }
  return oggOk;
}

// Self-hosted samples use '#'->'s' in filenames (a literal '#' is a URL fragment
// delimiter some static hosts mishandle); rewrite the request to match. On a
// browser that can't decode ogg (Safari/iOS), swap the request to the vendored
// m4a so the grand piano actually sounds there.
function instrumentFetch(url: string): Promise<Response> {
  let u = url.replace(/%23/gi, "s").replace(/#/g, "s");
  if (!canPlayOgg() && u.endsWith(".ogg")) u = `${u.slice(0, -4)}.m4a`;
  return fetch(u);
}

async function build(id: InstrumentId): Promise<Instrument> {
  const def = INSTRUMENTS[id];
  const { ctx, master, reverb } = getGraph();

  // Per-instrument nodes: dry to master, plus a send to the shared reverb at the
  // instrument's own wet level. Master volume governs both.
  const out = ctx.createGain();
  out.connect(master);
  const send = ctx.createGain();
  send.gain.value = def.reverbWet;
  out.connect(send);
  send.connect(reverb);

  const smplr = await import("smplr");
  let inst: Instrument;
  if (def.smplr.kind === "splendid") {
    inst = new smplr.SplendidGrandPiano(ctx, {
      destination: out,
      baseUrl: def.smplr.baseUrl,
      formats: def.smplr.formats,
      notesToLoad: GRAND_NOTES_TO_LOAD,
      storage: { fetch: instrumentFetch },
    });
  } else {
    // Self-hosted gleitz soundfont (.js) under /samples/sf - instrumentUrl points
    // at our own origin, so there is no runtime CDN dependency.
    inst = new smplr.Soundfont(ctx, {
      destination: out,
      instrumentUrl: def.smplr.url,
    });
  }
  await inst.load;
  return inst;
}

function ensure(id: InstrumentId): Promise<Instrument> {
  const have = loaded.get(id);
  if (have) return Promise.resolve(have);
  const inflight = loading.get(id);
  if (inflight) return inflight;
  const p = build(id)
    .then((inst) => {
      loaded.set(id, inst);
      loading.delete(id);
      return inst;
    })
    .catch((err) => {
      loading.delete(id); // let the next gesture retry
      throw err;
    });
  loading.set(id, p);
  return p;
}

/** Load an instrument (default: the current one). Idempotent; gesture-originated. */
export function load(id: InstrumentId = current): Promise<unknown> {
  return ensure(id);
}

/**
 * Switch instruments without a silent gap: load the new one while the old keeps
 * playing, and only make it current once it is ready. The last call wins, so a
 * slow load from a view already left cannot take over.
 */
export async function setInstrument(id: InstrumentId): Promise<void> {
  const mine = ++switches;
  await ensure(id);
  if (mine === switches) current = id;
}

export function isReady(id: InstrumentId = current): boolean {
  return loaded.has(id);
}

export function isLoading(id: InstrumentId): boolean {
  return loading.has(id);
}

function releaseActive(time: number): void {
  for (const stop of activeVoices) {
    try {
      stop(time);
    } catch {
      /* already released */
    }
  }
  activeVoices = [];
}

/** Strike a whole chord. `manual` true gives a fixed release; false rings until
 *  the next chord (legato). Replaces the old instant hard cut. */
export function playChord(notes: string[], opts?: { manual?: boolean }): void {
  const inst = loaded.get(current);
  if (!inst) return;
  unlock();
  const t = getGraph().ctx.currentTime + LOOKAHEAD;
  releaseActive(t + OVERLAP);
  const duration = opts?.manual ? MANUAL_RELEASE : undefined;
  activeVoices = notes.map((note) =>
    inst.start({ note, velocity: CHORD_VELOCITY, time: t, duration }),
  );
}

export interface PlayNoteOptions {
  /** Softer, for a melody the app plays. */
  melody?: boolean;
  /** Absolute AudioContext time, for a look-ahead scheduler; omit for "now". */
  time?: number;
  /** Seconds the note lasts; omit to let it ring. */
  duration?: number;
}

/** Strike a single note the app plays, ringing alongside anything already sounding.
 *  Keys a person plays go through `keys` below. */
export function playNote(note: string, opts?: PlayNoteOptions): void {
  const inst = loaded.get(current);
  if (!inst) return;
  unlock();
  const t = opts?.time ?? getGraph().ctx.currentTime + LOOKAHEAD;
  inst.start({ note, velocity: opts?.melody ? MELODY_VELOCITY : NOTE_VELOCITY, time: t, duration: opts?.duration });
}

let sustain: Sustain | null = null;
export function getSustain(): Sustain {
  return (sustain ??= readSustain());
}
export function setSustain(value: Sustain): void {
  sustain = value;
  saveSustain(value);
}

let strikes = 0;
/** The keys a person plays, on any input: each note lasts as the sustain setting says. */
export const keys = createHeldKeys(
  {
    now: () => (hasGraph() ? getGraph().ctx.currentTime : 0),
    strike: (note, duration) => {
      const inst = loaded.get(current);
      if (!inst) return null;
      unlock();
      const time = getGraph().ctx.currentTime + LOOKAHEAD;
      // Stopping a voice stops all that share its stopId, by default the note, so
      // without its own a key let go would also cut the same note in the app's tune.
      const stopId = `key-${++strikes}`;
      const stop = inst.start({ note, stopId, velocity: NOTE_VELOCITY, time, duration });
      return (at) => {
        try {
          // Never before its own onset.
          stop(Math.max(at, time + LOOKAHEAD));
        } catch {
          /* already ended */
        }
      };
    },
  },
  getSustain,
);

/**
 * A short synthesised metronome click - zero asset - scheduled dry through the
 * master gain (so the volume slider governs it too). `accent` marks the bar's
 * downbeat (a little higher + louder). `time` is an absolute ctx time for the
 * look-ahead scheduler; omit for "now". No-ops until the graph exists.
 */
export function click(accent = false, time?: number): void {
  if (!hasGraph()) return;
  const { ctx, master } = getGraph();
  const t = time ?? ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "square";
  osc.frequency.value = accent ? 2000 : 1400;
  const peak = accent ? 0.42 : 0.26;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + 0.06);
  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
  };
}

export function stopAll(): void {
  try {
    loaded.get(current)?.stop();
  } catch {
    /* nothing playing */
  }
  activeVoices = [];
  keys.clear();
}

export { setVolume };
