// staff.up-down.pic, playable as staff.up-down.play. Five notes climb the staff,
// each joined by a dotted guide to its key. Pressing a key rings its note and
// grows the head to 1.15 for 300ms; pressing a note head (a button with a hit
// area 44px across) plays it and shows its key pressed for 400ms.

import { Keys } from "../kit/Keys.tsx";
import { midiOf, rangeOf, spokenKey, letterOf, midisIn } from "../kit/keys-model.ts";
import { drawStaff } from "../kit/staff-draw.tsx";
import { HEAD_RY_G, gapFor, noteG } from "../kit/staff-model.ts";
import { useTheoryInput } from "../kit/TheoryInput.tsx";
import { reducedMotion as reduced, useFlash } from "../kit/useFlash.ts";

const NOTES = ["C4", "D4", "E4", "F4", "G4"] as const;
const RANGE = rangeOf("C4", "G4");
const PAD = 30;
const RING_MS = 300;
const KEY_LIGHT_MS = 400;

export function StaffUpDown({ alt }: { alt: string }) {
  const input = useTheoryInput();
  const [ringed, ring] = useFlash(RING_MS);
  const [lit, light] = useFlash(KEY_LIGHT_MS);
  const names = Object.fromEntries(midisIn(RANGE, true).map((m) => [m, letterOf(m)]));

  return (
    <Keys
      playable
      label={alt}
      range={RANGE}
      padX={PAD}
      top={(narrow) => 7.5 * gapFor(narrow)}
      names={names}
      pressed={lit}
      onPress={ring}
      overlay={(geo) => {
        const g = gapFor(geo.narrow);
        const off = -geo.top + 1.5 * g;
        const notes = NOTES.map((n) => {
          const midi = midiOf(n);
          const x = geo.keyOf(midi)?.cx ?? 0;
          const on = ringed.has(midi);
          return {
            key: n,
            note: n,
            clef: "treble" as const,
            x,
            hand: "right" as const,
            ring: on,
            scale: on && !reduced() ? 1.15 : 1,
            button: {
              label: `Play ${spokenKey(midi)}`,
              onPress: () => {
                input?.play(midi);
                light(midi);
              },
            },
          };
        });
        return (
          <>
            {NOTES.map((n) => {
              const x = geo.keyOf(midiOf(n))?.cx ?? 0;
              return (
                <line
                  key={`g${n}`}
                  className="th-guide th-guide--dotted"
                  x1={x}
                  x2={x}
                  y1={off + (noteG(n, "treble") + HEAD_RY_G + 0.3) * g}
                  y2={-2}
                />
              );
            })}
            <g transform={`translate(0 ${off})`}>
              {drawStaff({ g, x0: -PAD, x1: geo.width + PAD, marks: true, notes })}
            </g>
          </>
        );
      }}
    />
  );
}
