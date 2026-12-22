// The grand staff on the Free play screen: the chord on screen as open heads,
// drawn with the Theory kit's drawStaff. Empty before the first note. The
// drawing is in a fixed 16px line gap and scales with its box (the viewBox), so
// a phone just shows it smaller. Height grows only when a note needs room above
// or below the two staves.

import { useMemo } from "react";
import type { ChordName } from "../music/chord-name.ts";
import { drawStaff } from "../theory/kit/staff-draw.tsx";
import { LOWER_BOTTOM } from "../theory/kit/staff-model.ts";
import { FREE_PLAY_COPY } from "./copy.ts";
import { freePlayStaffNotes, staffExtentG } from "./staff-notes.ts";

const G = 16;
const WIDTH = 320;
/** Where the notes sit: right of the hand marks, a little left of centre to leave room for signs. */
const NOTE_X = 190;
/** Room, in g, kept above the top line and below the bottom line, and past the furthest head. */
const PAD = 3;
const HEAD_ROOM = 1.6;

export function FreePlayStaff({ notes, chord, dimmed }: { notes: readonly string[]; chord: ChordName | null; dimmed: boolean }) {
  const { staffNotes, top, bottom } = useMemo(() => {
    const staffNotes = freePlayStaffNotes(notes, chord, G, NOTE_X);
    const ext = staffNotes.length ? staffExtentG(staffNotes) : null;
    return {
      staffNotes,
      top: Math.min(-PAD, ext ? ext.top - HEAD_ROOM : 0),
      bottom: Math.max(LOWER_BOTTOM + PAD, ext ? ext.bottom + HEAD_ROOM : 0),
    };
  }, [notes, chord]);

  return (
    <svg
      className={dimmed ? "fp-staff is-dimmed" : "fp-staff"}
      viewBox={`0 ${top * G} ${WIDTH} ${(bottom - top) * G}`}
      role="img"
      aria-label={FREE_PLAY_COPY.staffLabel}
      focusable="false"
    >
      {drawStaff({ g: G, x0: 1, x1: WIDTH - 1, grand: true, marks: true, notes: staffNotes })}
    </svg>
  );
}
