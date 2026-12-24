// Pure logic for the Home hero's glass keyboard: which keys are on screen, where
// each one sits, which hand colour it glows, which computer key plays it, and
// which render mode the band uses. React-free and three-free, unit-tested under
// node --test (keys.test.ts). The 3D scene and the still pictures' overlay both draw
// from heroKeys(), so the two always show the same keyboard.

export type Hand = "left" | "right";

export interface HeroKey {
  /** MIDI note number. */
  midi: number;
  /** Sharp-spelled scientific pitch ("C4", "C#4"), the engine's spelling. */
  note: string;
  black: boolean;
  /**
   * Horizontal centre in white-key widths, measured from the left edge of the
   * lowest white key (the first white key's centre is 0.5).
   */
  x: number;
  /** Left half glows teal (--hand-left), right half amber (--hand-right). */
  hand: Hand;
}

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const BLACK = new Set([1, 3, 6, 8, 10]);

export function isBlack(midi: number): boolean {
  return BLACK.has(((midi % 12) + 12) % 12);
}

/** Sharp-spelled scientific pitch for a MIDI number (60 -> "C4"). */
export function noteName(midi: number): string {
  return `${NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
}

/** Visible range: two octaves (C3-C5) on wide bands, one (C4-C5) on narrow. */
export interface HeroRange {
  low: number;
  high: number;
}

export const WIDE_RANGE: HeroRange = { low: 48, high: 72 };
export const NARROW_RANGE: HeroRange = { low: 60, high: 72 };
/** Band widths below this (CSS px) show the narrow range. */
export const NARROW_BELOW = 640;

export function rangeFor(bandWidth: number): HeroRange {
  return bandWidth < NARROW_BELOW ? NARROW_RANGE : WIDE_RANGE;
}

/**
 * The key on screen that stands for `midi`. A note on the board is its own key.
 * A note past either end lights the same note name in the octave at that end, so
 * every key of a bigger MIDI keyboard shows: on the two-octave board, notes above
 * it land right of middle C (a high C on the top C) and notes below it land left.
 */
export function shownKey(midi: number, { low, high }: HeroRange): number {
  if (midi > high) return high - ((((high - midi) % 12) + 12) % 12);
  if (midi < low) return low + ((((midi - low) % 12) + 12) % 12);
  return midi;
}

/** The keys to light for the notes held now. Two notes can share one key. */
export function shownKeys(held: Iterable<number>, range: HeroRange): Set<number> {
  return new Set(Array.from(held, (m) => shownKey(m, range)));
}

/**
 * The keys from `low` to `high` inclusive. Both ends must be white keys. Black
 * keys sit on the boundary between their two white neighbours. A key whose
 * centre is left of the keyboard's middle is a left-hand key; the middle key
 * itself (C4 on the two-octave board) belongs to the right hand.
 */
export function heroKeys({ low, high }: HeroRange): HeroKey[] {
  if (isBlack(low) || isBlack(high) || high < low) {
    throw new Error(`hero range must run white key to white key: ${low}-${high}`);
  }
  const keys: Omit<HeroKey, "hand">[] = [];
  let whites = 0;
  for (let midi = low; midi <= high; midi++) {
    const black = isBlack(midi);
    const x = black ? whites : whites + 0.5;
    if (!black) whites++;
    keys.push({ midi, note: noteName(midi), black, x });
  }
  const middle = whites / 2;
  return keys.map((k) => ({ ...k, hand: k.x < middle - 1e-9 ? "left" : "right" }));
}

/** Number of white keys in a range (the keyboard's width in white-key units). */
export function whiteCount(range: HeroRange): number {
  let n = 0;
  for (let m = range.low; m <= range.high; m++) if (!isBlack(m)) n++;
  return n;
}

/**
 * Computer keys, by KeyboardEvent.code (physical position, so it holds on any
 * layout), as semitone offsets from the lowest visible C. The tracker layout:
 * the bottom letter row is the lower octave (Z = C, S = C#, X = D ...), the top
 * letter row the upper octave (Q = C, 2 = C#, W = D ...), and I O P carry on
 * into the octave above. A is the B under Z, for a keyboard that shows it.
 */
const CODE_OFFSETS: Record<string, number> = {
  KeyA: -1, KeyZ: 0, KeyS: 1, KeyX: 2, KeyD: 3, KeyC: 4, KeyV: 5, KeyG: 6, KeyB: 7,
  KeyH: 8, KeyN: 9, KeyJ: 10, KeyM: 11, Comma: 12, KeyL: 13, Period: 14,
  KeyQ: 12, Digit2: 13, KeyW: 14, Digit3: 15, KeyE: 16, KeyR: 17, Digit5: 18,
  KeyT: 19, Digit6: 20, KeyY: 21, Digit7: 22, KeyU: 23, KeyI: 24, Digit9: 25,
  KeyO: 26, Digit0: 27, KeyP: 28,
};

/**
 * The MIDI note a computer key plays on this range, or null when the key is not
 * mapped or would land off the visible keyboard. A range that does not start on
 * a C keeps the two-octave board's places, so Q is still Middle C.
 */
export function midiForCode(code: string, range: HeroRange): number | null {
  const offset = CODE_OFFSETS[code];
  if (offset === undefined) return null;
  const midi = (range.low % 12 === 0 ? range.low : WIDE_RANGE.low) + offset;
  return midi >= range.low && midi <= range.high ? midi : null;
}

/**
 * Whether a key event should play the hero. Never while typing in a field,
 * never with a modifier (browser and OS shortcuts stay theirs), never on a
 * repeat; Tab, Enter and Space are not mapped, so focus never gets trapped.
 */
export function shouldHandleKey(e: {
  code: string;
  repeat: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  targetIsField: boolean;
}): boolean {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.targetIsField) return false;
  return e.code in CODE_OFFSETS;
}

export type HeroMode = "3d" | "3d-still" | "static";

/**
 * How the band renders. No WebGL: the still pictures (still playable).
 * Reduced motion: the 3D scene without the idle shimmer (a press still lights a
 * key). Otherwise the full animated scene.
 */
export function chooseHeroMode(env: { webgl: boolean; reducedMotion: boolean }): HeroMode {
  if (!env.webgl) return "static";
  return env.reducedMotion ? "3d-still" : "3d";
}

/**
 * The 3D scene (three.js, ~130 kB gz) loads on the first of these, not at page
 * load: until then the band shows a still render of the same scene. A phone
 * that only looks at Home never pays for the scene, and the page settles fast.
 */
export const ARM_EVENTS = ["pointermove", "pointerdown", "touchstart", "keydown", "wheel", "scroll"] as const;

/** The still render of the scene for this range (public/hero, made by scripts/hero-poster.mjs). */
export function posterFor(range: HeroRange, tipped = false): string {
  return `hero/poster-${range === NARROW_RANGE ? "narrow" : "wide"}${tipped ? "-tipped" : ""}.webp`;
}
/** Pixel size of the stills. scripts/hero-poster.mjs prints it. */
export const POSTER_SIZE = { wide: [1722, 540], narrow: [716, 438] } as const;

/**
 * A tap on the still, before the scene is up, is replayed on the scene's first
 * frame when it is this recent; an older one is dropped, so a slow load never
 * lights a key long after the finger left.
 */
export const PENDING_TAP_MS = 2000;
export function isTapFresh(tappedAt: number, now: number, maxMs = PENDING_TAP_MS): boolean {
  const age = now - tappedAt;
  return age >= 0 && age < maxMs;
}

/** Glow decay after release: 1 at release, 0 after `ms`. Smooth-out curve. */
export const GLOW_FADE_MS = 900;
export function glowAfterRelease(sinceReleaseMs: number, fadeMs = GLOW_FADE_MS): number {
  if (sinceReleaseMs <= 0) return 1;
  if (sinceReleaseMs >= fadeMs) return 0;
  const t = 1 - sinceReleaseMs / fadeMs;
  return t * t;
}
