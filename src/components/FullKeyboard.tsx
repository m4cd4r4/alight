// One continuous keyboard across a chosen range (49/61/76/88 keys). The two
// hand ranges (left C2-E3, right F3-B4) render exactly as the per-hand Keyboard
// does - lit in their hand colour for now/next/held. Keys outside both ranges
// sit faint ("ghost") so you can see where your hands belong on the whole piano,
// and still light up when you play them (live MIDI / pointer), so a note pressed
// anywhere on the controller shows.

import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent } from "react";
import { Note } from "tonal";
import { LEFT_HAND, RIGHT_HAND } from "../music/hand-ranges.ts";
import { pitchClassOf, prettify } from "../music/notes.ts";
import type { Hand, KeyState, VoicedNote } from "../music/types.ts";
import { HandMarker } from "./HandMarker.tsx";
import { spokenNote } from "./Keyboard.tsx";
import { blackKeysFor, type KeyboardSize, WHITE_WIDTH, whiteKeysInRange } from "./keyboard-geometry.ts";

type StyleWithVars = CSSProperties & Record<`--${string}`, string>;

// The hand ranges, matched to the per-hand keyboards.
const LEFT_LO = LEFT_HAND.loMidi;
const LEFT_HI = LEFT_HAND.hiMidi;
const RIGHT_LO = RIGHT_HAND.loMidi;
const RIGHT_HI = RIGHT_HAND.hiMidi;

interface Lit {
  hand: Hand;
  data: VoicedNote;
}

interface FullKeyboardProps {
  startNote: string;
  endNote: string;
  leftNow: VoicedNote[];
  rightNow: VoicedNote[];
  leftNext: VoicedNote[];
  rightNext: VoicedNote[];
  leftHeld?: VoicedNote[];
  rightHeld?: VoicedNote[];
  /** Notes the player is physically holding (live MIDI / pointer). */
  playedNotes?: ReadonlySet<string>;
  size?: KeyboardSize;
  showFingering?: boolean;
  /** When set, every key is tappable and calls back with its note (e.g. "C#4"). */
  onPressNote?: (note: string) => void;
  /** A tapped key came up (pointer up, cancelled or slid off; Enter/Space released). */
  onReleaseNote?: (note: string) => void;
  /**
   * Fade the keys outside both hand ranges (default true). Free play has no
   * hands to place, so it turns this off and every key reads the same.
   */
  ghostOutsideHands?: boolean;
  /**
   * Label text per lit key, keyed by the key's note name ("D#4" -> "E♭"). A lit key
   * with no entry gets its sharp-spelled pitch class, as before.
   */
  keyLabels?: ReadonlyMap<string, string>;
}

/** Whether a key sits inside a hand range; null means outside both (a ghost key). */
function inHandRange(note: string): boolean {
  const m = Note.midi(note);
  return m !== null && ((m >= LEFT_LO && m <= LEFT_HI) || (m >= RIGHT_LO && m <= RIGHT_HI));
}

function litMap(left: VoicedNote[], right: VoicedNote[]): Map<string, Lit> {
  const map = new Map<string, Lit>();
  for (const n of left) map.set(n.note, { hand: "left", data: n });
  for (const n of right) map.set(n.note, { hand: "right", data: n });
  return map;
}

export function FullKeyboard({
  startNote,
  endNote,
  leftNow,
  rightNow,
  leftNext,
  rightNext,
  leftHeld,
  rightHeld,
  playedNotes,
  size = "sm",
  showFingering = false,
  onPressNote,
  onReleaseNote,
  ghostOutsideHands = true,
  keyLabels,
}: FullKeyboardProps) {
  // A playable key is a real button, as on the per-hand Keyboard: focusable,
  // Enter/Space-activated, named for a screen reader.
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

  const whites = whiteKeysInRange(startNote, endNote);
  const blacks = blackKeysFor(whites);
  const whiteW = WHITE_WIDTH[size];

  const nowMap = litMap(leftNow, rightNow);
  const heldMap = litMap(leftHeld ?? [], rightHeld ?? []);
  const nextMap = litMap(leftNext, rightNext);

  function litFor(name: string): { state: KeyState; lit: Lit } | null {
    const now = nowMap.get(name);
    if (now) return { state: "now", lit: now };
    const held = heldMap.get(name);
    if (held) return { state: "held", lit: held };
    const next = nextMap.get(name);
    if (next) return { state: "next", lit: next };
    return null;
  }

  function classNames(name: string, base: string, lit: { state: KeyState; lit: Lit } | null): string {
    const cls = ["pck-key", base];
    if (lit) cls.push(`is-${lit.lit.hand}`, `is-${lit.state}`);
    else if (ghostOutsideHands && !inHandRange(name)) cls.push("is-ghost");
    if (onPressNote) cls.push("is-playable");
    if (playedNotes?.has(name)) cls.push("is-played", lit?.state === "now" ? "is-correct" : "is-wrong");
    return cls.join(" ");
  }

  function label(name: string, lit: Lit, state: KeyState) {
    return (
      <>
        <span className="pck-marker">
          <HandMarker hand={lit.hand} filled={state === "now"} />
        </span>
        <span className="pck-note t-mono">{keyLabels?.get(name) ?? prettify(pitchClassOf(name))}</span>
        {showFingering && <span className="pck-finger">{lit.data.finger}</span>}
      </>
    );
  }

  return (
    <div className={`pck-keyboard pck-full pck-${size}`}>
      <div className="pck-whites">
        {whites.map((name) => {
          const lit = litFor(name);
          return (
            <div key={name} className={classNames(name, "pck-white", lit)} {...playableProps(name)}>
              {lit && label(name, lit.lit, lit.state)}
            </div>
          );
        })}
      </div>
      {blacks.map(({ name, offsetIndex }) => {
        const lit = litFor(name);
        const style = { "--offset": `${offsetIndex * whiteW}px` } as StyleWithVars;
        return (
          <div key={name} className={classNames(name, "pck-black", lit)} style={style} {...playableProps(name)}>
            {lit && label(name, lit.lit, lit.state)}
          </div>
        );
      })}
    </div>
  );
}
