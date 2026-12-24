// What happens to a note when its key is let go. React-free and engine-free (the
// engine hands in how to strike and what time it is), so it runs under node --test.
//
// Only keys a person plays come through here. What the app plays (a song, a lesson's
// tune) has its own lengths and is not changed by the setting.

/** piano: stops with the key, a pedal holds it. short: rings a little after. long: rings until it dies away. */
export type Sustain = "piano" | "short" | "long";

export const SUSTAIN_OPTIONS: readonly { value: Sustain; label: string }[] = [
  { value: "piano", label: "Like a piano" },
  { value: "short", label: "Short" },
  { value: "long", label: "Long" },
];

export const DEFAULT_SUSTAIN: Sustain = "piano";
const STORE_KEY = "alight:sustain";

export function readSustain(): Sustain {
  try {
    const saved = localStorage.getItem(STORE_KEY);
    if (SUSTAIN_OPTIONS.some((o) => o.value === saved)) return saved as Sustain;
  } catch {
    /* storage disabled */
  }
  return DEFAULT_SUSTAIN;
}

export function saveSustain(value: Sustain): void {
  try {
    localStorage.setItem(STORE_KEY, value);
  } catch {
    /* storage disabled */
  }
}

/** The source of every key on a MIDI keyboard. Any other source is a screen or computer key. */
export const MIDI_SOURCE = "midi";

/** A click or a tap is far shorter than a played note, so it sounds for at least this long (seconds). */
export const TAP_MIN = 0.4;
/** "short": how long a note goes on after its key is let go. */
export const SHORT_TAIL = 0.8;
/** A note set off by something that is not a key (a chord pad, a note on a staff), so nothing lets it go. */
export const RING = 1.5;

export interface Voices {
  /** Sounds a note, for `duration` seconds or until stopped. Null while nothing can sound. */
  strike: (note: string, duration?: number) => ((time: number) => void) | null;
  /** The audio clock, in seconds. */
  now: () => number;
}

interface Voice {
  note: string;
  /** The earliest it may stop. */
  until: number;
  stop: (time: number) => void;
}

export interface HeldKeys {
  press: (note: string, source: string) => void;
  release: (note: string, source: string) => void;
  /** Lets go of every key of one source: an unplugged keyboard, a window left. */
  releaseAll: (source: string) => void;
  pedal: (down: boolean) => void;
  ring: (note: string) => void;
  /** Forgets every note, when the engine has already silenced them. */
  clear: () => void;
}

export function createHeldKeys(voices: Voices, setting: () => Sustain): HeldKeys {
  /** By source, then by note: a note held on two inputs is two voices. */
  const down = new Map<string, Map<string, Voice>>();
  /** Keys let go while the pedal was down. */
  let pedalled: Voice[] = [];
  let pedalDown = false;

  const end = (v: Voice) => {
    const tail = setting() === "short" ? SHORT_TAIL : 0;
    v.stop(Math.max(voices.now() + tail, v.until));
  };

  const letGo = (v: Voice) => {
    if (setting() === "long") return;
    if (pedalDown) pedalled.push(v);
    else end(v);
  };

  const release = (note: string, source: string) => {
    const v = down.get(source)?.get(note);
    if (!v) return;
    down.get(source)!.delete(note);
    letGo(v);
  };

  return {
    press(note, source) {
      release(note, source); // its release never came
      // One string: striking it again ends what the pedal was holding.
      const again = pedalled.filter((v) => v.note === note);
      pedalled = pedalled.filter((v) => v.note !== note);
      const at = voices.now();
      again.forEach((v) => v.stop(at));
      const stop = voices.strike(note);
      if (!stop) return;
      const until = source === MIDI_SOURCE ? at : at + TAP_MIN;
      if (!down.has(source)) down.set(source, new Map());
      down.get(source)!.set(note, { note, until, stop });
    },
    release,
    releaseAll(source) {
      const theirs = [...(down.get(source)?.values() ?? [])];
      down.delete(source);
      theirs.forEach(letGo);
    },
    pedal(on) {
      pedalDown = on;
      if (on) return;
      const were = pedalled;
      pedalled = [];
      were.forEach(end);
    },
    ring(note) {
      voices.strike(note, setting() === "long" ? undefined : RING);
    },
    clear() {
      down.clear();
      pedalled = [];
    },
  };
}
