// The two pictures above the keys. TuneRoll draws a tune as note pills over its
// beats: width is length, height is pitch, so the rhythm and the shape of the
// tune are both visible before any staff is taught. ChordStaff draws the same
// targets on Theory's own staff.

import { useRef } from "react";
import { noteName } from "../../hero/keys.ts";
import { barBoundary, beatCentre, grid, pillBox, rowWidth } from "../../theory/kit/beats-model.ts";
import { letterOf } from "../../theory/kit/keys-model.ts";
import { Staff } from "../../theory/kit/Staff.tsx";
import { noteG } from "../../theory/kit/staff-model.ts";
import { useNarrow } from "../../theory/kit/useNarrow.ts";
import { barOf } from "./walk.ts";
import type { Part, Target } from "./types.ts";

/** What a target shows: still to come, asked for now, played, or gone by unplayed. */
export type Mark = "todo" | "now" | "done" | "gone";

interface RollProps {
  part: Part;
  marks: readonly Mark[];
  /** Index of the target asked for or sounding. */
  at: number;
  /** Beat ticking now, or null. */
  beat: number | null;
  /** Letters on the pills. */
  letters: boolean;
}

const WIDE = 696;
const NARROW = 326;
const GAP = 16;
const LANE = 26;
const PILL = 24;
const DOT = 6;
const ROW_GAP = 18;
/** On a phone only the row being played and the next one show. */
const NARROW_ROWS = 2;

export function TuneRoll({ part, marks, at, beat, letters }: RollProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const narrow = useNarrow(wrap);
  const { barLen, beats, targets, foot, chordName } = part;
  const rowBeats = narrow ? 4 : 8;
  const bars = rowBeats / barLen;
  const width = narrow ? NARROW : WIDE;
  const g = grid(barLen, (width - (bars - 1) * GAP) / rowBeats, GAP);

  const pitches = [...new Set(targets.flatMap((t) => t.notes))].sort((a, b) => a - b);
  const lanes = chordName ? 1 : pitches.length;
  const lanesH = lanes * LANE;
  const rowH = lanesH + 10 + 2 * DOT + 22;
  const rows = Math.ceil(beats / rowBeats);
  const current = targets[Math.min(at, targets.length - 1)];
  const currentRow = current ? Math.floor(barOf(current, barLen) / bars) : 0;
  const shown = narrow ? Math.min(NARROW_ROWS, rows) : rows;
  const firstRow = Math.min(currentRow, rows - shown);
  const height = shown * rowH + (shown - 1) * ROW_GAP;

  const pill = (t: Target, i: number, y0: number, from: number) => {
    const box = pillBox(t.start - from, t.len, g);
    const mark = marks[i];
    const bodies = chordName ? [{ lane: 0, text: chordName }] : t.notes.map((n) => ({ lane: pitches.indexOf(n), text: letterOf(n) }));
    return (
      <g key={i} className="lt-note" data-mark={mark}>
        {bodies.map(({ lane, text }) => {
          const y = y0 + (lanes - 1 - lane) * LANE;
          return (
            <g key={lane}>
              <rect className="lt-pill" x={box.x} y={y} width={box.width} height={PILL} rx={PILL / 2} />
              {letters ? (
                <text className="lt-pilltext" x={box.x + Math.min(box.width / 2, 22)} y={y + 17} textAnchor="middle" fontSize={14}>
                  {text}
                </text>
              ) : null}
            </g>
          );
        })}
        {foot === "words" && t.word ? (
          <text className="lt-word" x={box.x + 4} y={y0 + lanesH + 10 + 2 * DOT + 18} fontSize={14}>
            {t.word}
          </text>
        ) : null}
      </g>
    );
  };

  return (
    <div className="lt-roll" ref={wrap}>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ maxWidth: width }} role="img" aria-label={part.alt} focusable="false">
        {Array.from({ length: shown }, (_, r) => {
          const row = firstRow + r;
          const from = row * rowBeats;
          const y0 = r * (rowH + ROW_GAP);
          const n = Math.min(rowBeats, beats - from);
          return (
            <g key={row}>
              {Array.from({ length: Math.ceil(n / barLen) - 1 }, (_, b) => (
                <line key={b} className="lt-barline" x1={barBoundary(b, g)} x2={barBoundary(b, g)} y1={y0} y2={y0 + lanesH + 10 + 2 * DOT} />
              ))}
              <line className="lt-ground" x1={0} x2={rowWidth(n, g)} y1={y0 + lanesH + 3} y2={y0 + lanesH + 3} />
              {Array.from({ length: n }, (_, i) => {
                const cx = beatCentre(i, g) - g.cell / 2 + DOT + 6;
                const cy = y0 + lanesH + 10 + DOT;
                return (
                  <g key={i}>
                    <circle className="lt-dot" data-on={beat === from + i || undefined} data-first={i % barLen === 0 || undefined} cx={cx} cy={cy} r={DOT} />
                    {foot === "count" ? (
                      <text className="lt-count" data-on={beat === from + i || undefined} x={cx} y={cy + DOT + 18} textAnchor="middle" fontSize={14}>
                        {(i % barLen) + 1}
                      </text>
                    ) : null}
                  </g>
                );
              })}
              {targets.map((t, i) => (t.start >= from && t.start < from + rowBeats ? pill(t, i, y0, from) : null))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** Room around a chord's heads inside its one ring, in line gaps. */
const RING_X = 1.25;
const RING_Y = 0.95;

export function ChordStaff({ part, marks, struck }: { part: Part; marks: readonly Mark[]; struck: readonly number[] }) {
  return (
    <Staff
      label={part.alt}
      width={520}
      padTop={1}
      padBottom={2.5}
      build={({ g, k }) => ({
        marks: true,
        // One ring round the whole chord: a ring on each note would overlap the next.
        extra: part.targets.map((t, i) => {
          if (marks[i] !== "now") return null;
          const ys = t.notes.map((midi) => noteG(noteName(midi), "treble"));
          const top = Math.min(...ys) - RING_Y;
          const height = Math.max(...ys) + RING_Y - top;
          const x = (110 + i * 112) * k;
          return <rect key={i} className="sn-ring" x={x - RING_X * g} y={top * g} width={2 * RING_X * g} height={height * g} rx={RING_X * g} />;
        }),
        notes: part.targets.flatMap((t, i) =>
          t.notes.map((midi) => ({
            key: `${i}-${midi}`,
            note: noteName(midi),
            clef: "treble" as const,
            x: (110 + i * 112) * k,
            hand: "right" as const,
            open: marks[i] !== "done" && !(marks[i] === "now" && struck.includes(midi)),
          })),
        ),
      })}
    />
  );
}
