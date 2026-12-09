// Smart-Chord pad row (RESEARCH.md #1 / GarageBand Smart Instruments): a row of
// large one-tap diatonic chords in the song's key. Tapping a pad sounds the
// chord - the kid/QWERTY-friendly affordance for playing a progression without
// finding the notes. The pads themselves come from the pure diatonicPads model;
// this is just the touch surface, so every pad is a >=56px primary target and
// the pad matching the current chord carries the accent.

import type { ChordPad } from "../music/chord-pads.ts";
import { parseChordRoot } from "../music/chord-pads.ts";
import { prettify } from "../music/notes.ts";

interface SmartChordRowProps {
  pads: ChordPad[];
  /** The chord symbol lit right now, so its pad reads as "current" (accent). */
  currentChordSymbol?: string;
  /** Sound the pad's chord (the parent voices + strikes + primes from the tap). */
  onPlayPad: (pad: ChordPad) => void;
}

function sameChord(a: string, b: string): boolean {
  const ra = parseChordRoot(a);
  const rb = parseChordRoot(b);
  return !!ra && !!rb && ra.pc === rb.pc && ra.isMinor === rb.isMinor;
}

export function SmartChordRow({ pads, currentChordSymbol, onPlayPad }: SmartChordRowProps) {
  return (
    <div className="v2-pads" role="group" aria-label="Smart chords in this key">
      {pads.map((pad) => {
        const current = !!currentChordSymbol && sameChord(pad.symbol, currentChordSymbol);
        return (
          <button
            key={pad.degree}
            type="button"
            className="v2-pad"
            data-current={current || undefined}
            aria-label={`Play ${prettify(pad.symbol)} (${pad.degree})`}
            // Pointer strikes on down (low latency); keyboard activates on
            // Enter/Space (the synthetic click carries no handler otherwise).
            onPointerDown={() => onPlayPad(pad)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onPlayPad(pad);
              }
            }}
          >
            <span className="v2-pad-name">{prettify(pad.symbol)}</span>
            <span className="v2-pad-degree t-mono">{pad.degree}</span>
          </button>
        );
      })}
    </div>
  );
}
