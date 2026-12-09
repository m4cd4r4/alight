// The nine pictures of The staff (docs/theory/PAGES.md, page "The staff").
// Only staff.up-down is playable. The two that show Play's own staff live in
// bar-pictures.tsx; the clefs and the up-down picture have files of their own.

import type { ReactNode } from "react";
import { Keys } from "../kit/Keys.tsx";
import { KEY_H, letterOf, midiOf, rangeOf, type KeyState } from "../kit/keys-model.ts";
import { word } from "../kit/marks.tsx";
import { Staff } from "../kit/Staff.tsx";
import { drawStaff } from "../kit/staff-draw.tsx";
import { HEAD_RY_G, gapFor, noteG } from "../kit/staff-model.ts";
import { BAR_PICTURES } from "./bar-pictures.tsx";
import { ClefsPicture } from "./ClefsPicture.tsx";
import { handsModel, linesModel } from "./staff-labels.ts";
import { StaffSteps } from "./StaffSteps.tsx";
import { StaffUpDown } from "./StaffUpDown.tsx";

type Picture = (alt: string) => ReactNode;

const C3_C5 = rangeOf("C3", "C5");
const MID_C = midiOf("C4");
const mark = (...midis: number[]) => Object.fromEntries(midis.map((m) => [m, "mark" as KeyState]));

export const STAFF_PICTURES: Record<string, Picture> = {
  "staff.lines.pic": (alt) => (
    <Staff
      label={alt}
      width={360}
      padTop={1.5}
      padBottom={3.4}
      build={({ g, narrow, width }) => {
        const model = linesModel(narrow);
        const wordY = 6.2 * g;
        return {
          notes: model.spots.map((s) => ({ key: s.note, note: s.note, clef: "treble" as const, x: s.x, hand: "right" as const })),
          extra: model.spots.map((s) => (
            <g key={s.label.text}>
              <line
                className="th-guide"
                x1={s.x}
                x2={s.x}
                y1={(noteG(s.note, "treble") + HEAD_RY_G + 0.3) * g}
                y2={wordY - 16}
              />
              {word(s.label.text, s.x, wordY, s.label.text, { bounds: [0, width] })}
            </g>
          )),
        };
      }}
    />
  ),

  "staff.up-down.pic": (alt) => <StaffUpDown alt={alt} />,

  "staff.steps.pic": (alt) => <StaffSteps alt={alt} />,

  "staff.hands.pic": (alt) => (
    <Staff
      label={alt}
      width={360}
      grand
      padTop={1.5}
      padBottom={1.5}
      build={({ g, narrow }) => {
        const model = handsModel(narrow);
        return {
          marks: true,
          x1: model.x1,
          notes: [
            { key: "g4", note: "G4", clef: "treble", x: model.noteX, hand: "right" },
            { key: "c3", note: "C3", clef: "bass", x: model.noteX, hand: "left" },
          ],
          extra: (
            <>
              {word("rh", model.labels[0].x, 2 * g + 5, model.labels[0].text, { anchor: "start" })}
              {word("lh", model.labels[1].x, 11 * g + 5, model.labels[1].text, { anchor: "start" })}
            </>
          ),
        };
      }}
    />
  ),

  "staff.clefs.pic": (alt) => <ClefsPicture alt={alt} />,

  "staff.middle-c.pic": (alt) => (
    <Keys
      label={alt}
      range={rangeOf("A3", "E4")}
      padX={40}
      top={(n) => 15 * gapFor(n)}
      bottom={36}
      states={mark(MID_C)}
      overlay={(geo) => {
        const g = gapFor(geo.narrow);
        const off = -geo.top + g;
        const x = geo.keyOf(MID_C)?.cx ?? 100;
        const upper = off + noteG("C4", "treble") * g;
        const lower = off + noteG("C4", "bass") * g;
        return (
          <>
            <g transform={`translate(0 ${off})`}>
              {drawStaff({
                g,
                x0: -40,
                x1: geo.width + 40,
                grand: true,
                marks: true,
                notes: [
                  { key: "up", note: "C4", clef: "treble", x, hand: "right" },
                  { key: "down", note: "C4", clef: "bass", x, hand: "left" },
                ],
              })}
            </g>
            <line className="th-guide th-guide--dotted" x1={x} x2={x} y1={lower + (HEAD_RY_G + 0.3) * g} y2={-2} />
            {word("rh", x + 30, upper + 5, "right hand", { anchor: "start" })}
            {word("lh", x + 30, lower + 5, "left hand", { anchor: "start" })}
            <line className="th-guide" x1={x} x2={x} y1={KEY_H + 4} y2={KEY_H + 12} />
            {word("mc", x, KEY_H + 26, "Middle C", { bounds: geo.bounds })}
          </>
        );
      }}
    />
  ),

  "staff.landmarks.pic": (alt) => {
    const f3 = midiOf("F3");
    const g4 = midiOf("G4");
    return (
      <Keys
        label={alt}
        range={C3_C5}
        top={(n) => 15.5 * gapFor(n)}
        states={mark(f3, MID_C, g4)}
        names={{ [f3]: letterOf(f3), [MID_C]: letterOf(MID_C), [g4]: letterOf(g4) }}
        overlay={(geo) => {
          const g = gapFor(geo.narrow);
          const off = -geo.top + 1.5 * g;
          const spots = [
            { note: "F3", clef: "bass" as const, hand: "left" as const, midi: f3 },
            { note: "C4", clef: "treble" as const, hand: "right" as const, midi: MID_C },
            { note: "G4", clef: "treble" as const, hand: "right" as const, midi: g4 },
          ].map((s) => ({ ...s, x: geo.keyOf(s.midi)?.cx ?? 0 }));
          return (
            <>
              {spots.map((s) => (
                <line
                  key={`g${s.note}`}
                  className="th-guide th-guide--dotted"
                  x1={s.x}
                  x2={s.x}
                  y1={off + (noteG(s.note, s.clef) + HEAD_RY_G + 0.3) * g}
                  y2={-2}
                />
              ))}
              <g transform={`translate(0 ${off})`}>
                {drawStaff({
                  g,
                  x0: 0,
                  x1: geo.width,
                  grand: true,
                  bright: [
                    ["treble", 1],
                    ["bass", 3],
                  ],
                  notes: spots.map((s) => ({ key: s.note, note: s.note, clef: s.clef, x: s.x, hand: s.hand })),
                })}
              </g>
            </>
          );
        }}
      />
    );
  },

  ...BAR_PICTURES,
};
