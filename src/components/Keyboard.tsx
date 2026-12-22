// A single keyboard limited to a fixed note range, with per-key highlight
// state. The diagram is literal: a lit key means "press exactly this key".
// Keys are styled divs (see piano.css); the hand marker is the only SVG.

import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent } from "react";
import { octaveOf, pitchClassOf, prettify } from "../music/notes.ts";
import type { Hand, KeyState, Light, VoicedNote } from "../music/types.ts";
import { HandMarker } from "./HandMarker.tsx";
import { blackKeysFor, type KeyboardSize, whiteKeysInRange } from "./keyboard-geometry.ts";

type StyleWithVars = CSSProperties & Record<`--${string}`, string>;

// A screen-reader-friendly key name, e.g. "C sharp 4" (the raw "C#4" reads
// unpredictably). Keys are the primary interactive surface of a kids' app, so a
// playable key must announce what pressing it does (V1 review 5).
export function spokenNote(name: string): string {
  const letter = pitchClassOf(name);
  const spelled = letter.includes("#") ? `${letter[0]} sharp` : letter;
  return `${spelled} ${octaveOf(name)}`;
}

interface KeyboardProps {
  hand: Hand;
  /** Inclusive range, scientific pitch, e.g. "C2" to "E3". */
  startNote: string;
  endNote: string;
  nowNotes: VoicedNote[];
  nextNotes: VoicedNote[];
  /** Notes still ringing but not struck this step (figure songs); shown dim. */
  heldNotes?: VoicedNote[];
  /**
   * How the `nowNotes` targets are drawn. "dim" is a faint tint with no label
   * and "off" shows nothing (the lessons' fading light); both stay targets, so
   * a held target still reads correct. Default "lit".
   */
  nowLight?: Light;
  /** Keys just played right: ringed as correct whatever their target state. */
  rightNotes?: ReadonlySet<string>;
  size?: KeyboardSize;
  showFingering?: boolean;
  /** When set, every key is tappable and calls back with its note (e.g. "C#4"). */
  onPressNote?: (note: string) => void;
  /** A tapped key came up (pointer up, cancelled or slid off; Enter/Space released). */
  onReleaseNote?: (note: string) => void;
  /**
   * Notes the player is physically holding right now (live MIDI / pointer),
   * orthogonal to the target. A held key that is a target reads "correct", one
   * that is not reads "wrong"; targets not yet held stay lit ("missing").
   */
  playedNotes?: ReadonlySet<string>;
}

export function Keyboard({
  hand,
  startNote,
  endNote,
  nowNotes,
  nextNotes,
  heldNotes,
  nowLight = "lit",
  rightNotes,
  size = "md",
  showFingering = true,
  onPressNote,
  onReleaseNote,
  playedNotes,
}: KeyboardProps) {
  const whites = whiteKeysInRange(startNote, endNote);
  const blacks = blackKeysFor(whites);

  // A playable key is a real button: focusable, Enter/Space-activated, and named
  // for a screen reader. Decorative keys (no onPressNote, e.g. the strip cells)
  // stay plain divs. (V1 review 5: keys were <div>s invisible to keyboard users.)
  const playableProps = (name: string) =>
    onPressNote
      ? {
          role: "button",
          tabIndex: 0,
          "aria-label": `Play ${spokenNote(name)}`,
          onKeyDown: (e: ReactKeyboardEvent) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              if (!e.repeat) onPressNote(name); // a key held down is one press
            }
          },
          onKeyUp: (e: ReactKeyboardEvent) => {
            if (e.key === "Enter" || e.key === " ") onReleaseNote?.(name);
          },
          onPointerDown: () => onPressNote(name),
          ...(onReleaseNote
            ? {
                onPointerUp: () => onReleaseNote(name),
                onPointerCancel: () => onReleaseNote(name),
                onPointerLeave: () => onReleaseNote(name),
              }
            : {}),
        }
      : {};

  const nowMap = new Map(nowNotes.map((n) => [n.note, n]));
  const heldMap = new Map((heldNotes ?? []).map((n) => [n.note, n]));
  const nextMap = new Map(nextNotes.map((n) => [n.note, n]));

  function keyState(name: string): { state: KeyState | null; data: VoicedNote | null } {
    const now = nowMap.get(name);
    if (now) return { state: "now", data: now };
    const held = heldMap.get(name);
    if (held) return { state: "held", data: held };
    const next = nextMap.get(name);
    if (next) return { state: "next", data: next };
    return { state: null, data: null };
  }

  // A faded target keeps its target state but draws dim (no label) or not at all.
  function keyClasses(name: string, base: string, state: KeyState | null): string[] {
    const cls = ["pck-key", base];
    const drawn = state === "now" && nowLight !== "lit" ? (nowLight === "dim" ? "dim" : null) : state;
    if (drawn) cls.push(`is-${hand}`, `is-${drawn}`);
    if (onPressNote) cls.push("is-playable");
    if (rightNotes?.has(name)) cls.push("is-played", "is-correct");
    else if (playedNotes?.has(name)) cls.push("is-played", state === "now" ? "is-correct" : "is-wrong");
    return cls;
  }

  const showLabel = (state: KeyState | null): state is KeyState => state !== null && (state !== "now" || nowLight === "lit");

  function label(name: string, finger: number, state: KeyState) {
    return (
      <>
        <span className="pck-marker">
          <HandMarker hand={hand} filled={state === "now"} />
        </span>
        <span className="pck-note t-mono">{prettify(pitchClassOf(name))}</span>
        {showFingering && <span className="pck-finger">{finger}</span>}
      </>
    );
  }

  return (
    <div className={`pck-keyboard pck-${size}`}>
      <div className="pck-whites">
        {whites.map((name) => {
          const { state, data } = keyState(name);
          const cls = keyClasses(name, "pck-white", state);
          return (
            <div key={name} className={cls.join(" ")} {...playableProps(name)}>
              {showLabel(state) && data && label(name, data.finger, state)}
            </div>
          );
        })}
      </div>
      {blacks.map(({ name, offsetIndex }) => {
        const { state, data } = keyState(name);
        const cls = keyClasses(name, "pck-black", state);
        // Offset tracks the CSS white-key width (not a fixed px), so the black
        // keys stay aligned when the keyboard shrinks fluidly on tablet widths.
        const style = { "--offset": `calc(var(--pck-white-w) * ${offsetIndex})` } as StyleWithVars;
        return (
          <div key={name} className={cls.join(" ")} style={style} {...playableProps(name)}>
            {showLabel(state) && data && label(name, data.finger, state)}
          </div>
        );
      })}
    </div>
  );
}
