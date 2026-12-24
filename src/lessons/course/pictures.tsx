// The two pictures above the keys. TuneRoll draws a tune as note pills over its
// beats: width is length, height is pitch, so the rhythm and the shape of the
// tune are both visible before any staff is taught. NoteStaff draws the same
// targets on Theory's own staff.

import { useRef } from "react";
import { noteName } from "../../hero/keys.ts";
import { barBoundary, beatCentre, grid, pillBox, rowWidth } from "../../theory/kit/beats-model.ts";
import { letterOf } from "../../theory/kit/keys-model.ts";
import { Staff } from "../../theory/kit/Staff.tsx";
import { LOWER_TOP, noteG, type Clef } from "../../theory/kit/staff-model.ts";
import { useNarrow } from "../../theory/kit/useNarrow.ts";
import { barOf, handAt, isLeftOnly, leftCount, lenOf, pictureStart, type HeldNote } from "./walk.ts";
import type { Part, Target } from "./types.ts";

/** What a target shows: still to come, asked for now, played, gone by unplayed, or not shown (by ear). */
export type Mark = "todo" | "now" | "done" | "gone" | "hidden";

interface RollProps {
  part: Part;
  marks: readonly Mark[];
  /** Index of the target asked for or sounding. */
  at: number;
  /** Notes struck earlier and still held: their pills stay lit. */
  held?: readonly HeldNote[];
  /** Beat ticking now, or null. */
  beat: number | null;
  /** Letters on the pills. */
  letters: boolean;
  /** A low screen: only the row being played shows, so the keys stay in view. */
  short: boolean;
  /**
   * On a low screen, how a picture with one line of chord names shows what comes
   * next: the next row under it, or, with no height for that, a row that starts on
   * the bar being played.
   */
  ahead?: "row" | "bar";
}

const WIDE = 696;
const NARROW = 326;
const GAP = 16;
/** Lane and pill heights, wide and narrow. */
const LANE = { wide: 26, narrow: 20 };
const PILL = { wide: 24, narrow: 18 };
/** A tune on five keys or more has closer lanes, so the keys under it stay in view. */
const MANY_LANES = 5;
const CLOSER = { wide: 2, narrow: 1 };
/** A tune over the left hand: neighbouring notes overlap in height, so it stays low, and the left hand's row sits under it. */
const TUNE_LANE = { wide: 13, narrow: 10 };
const TUNE_PILL = { wide: 22, narrow: 18 };
/** A tune over more keys than this is drawn with the same overlap, or it would push the keys off the screen. */
const MAX_LANES = 5;
const HAND_GAP = 7;
const DOT = 6;
const ROW_GAP = { tall: 18, short: 8 };
/** Only the row being played and the next one show, so the keys stay in view. */
const MAX_ROWS = 2;

export function TuneRoll({ part, marks, at, held = [], beat, letters, short, ahead }: RollProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const narrow = useNarrow(wrap);
  const { barLen, beats, targets, foot, names } = part;
  const bars = narrow ? 1 : 2;
  const rowBeats = bars * barLen;
  const width = narrow ? NARROW : WIDE;
  const g = grid(barLen, (width - (bars - 1) * GAP) / rowBeats, GAP);

  const overLeft = names === "tune";
  const pitches = [...new Set(targets.flatMap((t) => (overLeft ? t.notes.slice(leftCount(t)) : t.notes)))].sort((a, b) => a - b);
  const lanes = names === "letter" ? 1 : names === "hands" ? 2 : pitches.length;
  const size = narrow ? "narrow" : "wide";
  const closer = lanes >= MANY_LANES ? CLOSER[size] : 0;
  const overlap = overLeft || lanes > MAX_LANES;
  const laneH = overlap ? TUNE_LANE[size] : LANE[size] - closer;
  const pillH = overlap ? TUNE_PILL[size] : PILL[size] - closer;
  /** The top of the left hand's row, under the tune. */
  const leftY = (lanes - 1) * laneH + pillH + HAND_GAP;
  const lanesH = overLeft ? leftY + pillH : overlap ? (lanes - 1) * laneH + pillH : lanes * laneH;
  const rowH = lanesH + 10 + 2 * DOT + 22;
  const rows = Math.ceil(beats / rowBeats);
  const current = targets[Math.min(at, targets.length - 1)];
  const bar = current ? barOf(current, barLen) : 0;
  const oneLine = lanes === 1;
  const shown = short && !(oneLine && ahead === "row") ? 1 : Math.min(MAX_ROWS, rows);
  const rowGap = short ? ROW_GAP.short : ROW_GAP.tall;
  const start = pictureStart(bar, { barLen, beats, rowBeats, shown, byBar: short && (overLeft || (oneLine && ahead === "bar")) });
  const height = shown * rowH + (shown - 1) * rowGap;

  const pill = (t: Target, i: number, y0: number, from: number) => {
    const mark = marks[i];
    const name = t.chord ?? "";
    const box = pillBox(t.start - from, t.len, g);
    const bodies: { lane: number; text: string; hand: "left" | "right" | "both"; note?: number }[] =
      overLeft
        ? [
            ...t.notes.slice(leftCount(t)).map((n, k) => ({ lane: pitches.indexOf(n), text: letters ? letterOf(n) : "", hand: "right" as const, note: leftCount(t) + k })),
            // A chord by its name; one note by its letter, or with no light by the chord it starts.
            ...(leftCount(t) > 0 ? [{ lane: -1, text: leftCount(t) === 1 && letters ? letterOf(t.notes[0]) : name, hand: "left" as const, note: 0 }] : []),
          ]
        : names === "letter"
        ? [{ lane: 0, text: name, hand: leftCount(t) === 0 ? "right" : leftCount(t) === t.notes.length ? "left" : "both" }]
        : names === "hands"
          ? [
              ...(t.bass ? [{ lane: 0, text: letterOf(t.notes[0]), hand: "left" as const }] : []),
              ...(t.bass && t.notes.length === 1 ? [] : [{ lane: 1, text: name, hand: "right" as const }]),
            ]
          : t.notes.map((n, k) => ({ lane: pitches.indexOf(n), text: letterOf(n), hand: handAt(t, k), note: k }));
    return (
      <g key={i} className="lt-note" data-mark={mark}>
        {(mark === "hidden" ? [] : bodies).map(({ lane, text, hand, note }) => {
          const y = y0 + (lane < 0 ? leftY : (lanes - 1 - lane) * laneH);
          const own = note === undefined ? box : pillBox(t.start - from, lenOf(t, note), g);
          const isHeld = note !== undefined && mark !== "gone" && held.some((h) => h.target === i && h.note === note);
          return (
            <g key={lane} data-hand={hand} data-held={isHeld || undefined}>
              <rect className="lt-pill" x={own.x} y={y} width={own.width} height={pillH} rx={pillH / 2} />
              {letters || overLeft ? (
                <text className="lt-pilltext" x={box.x + Math.min(box.width / 2, 22)} y={y + pillH / 2 + 5} textAnchor="middle" fontSize={14}>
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
          const from = start + r * rowBeats;
          const y0 = r * (rowH + rowGap);
          const n = Math.min(rowBeats, beats - from);
          return (
            <g key={from}>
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
/** Where notes sit across the staff, at the wide size. */
const FIRST_X = 110;
const LAST_X = 484;
const MAX_STEP = 112;
/** More notes than this are shown two bars at a time. */
const MAX_NOTES = 8;

export function NoteStaff({ part, marks, struck, at }: { part: Part; marks: readonly Mark[]; struck: readonly number[]; at: number }) {
  const { targets, barLen } = part;
  const page = targets.length > MAX_NOTES ? 2 * barLen : part.beats;
  const from = Math.floor((targets[Math.min(at, targets.length - 1)]?.start ?? 0) / page + 1e-9) * page;
  const first = targets.findIndex((t) => t.start >= from - 1e-9);
  const shown = targets.filter((t) => t.start >= from - 1e-9 && t.start < from + page - 1e-9);
  const step = Math.min(MAX_STEP, (LAST_X - FIRST_X) / Math.max(1, shown.length - 1));
  // The left hand reads the bottom staff, drawn on its own.
  const left = isLeftOnly(targets);
  const clef: Clef = left ? "bass" : "treble";
  const line = left ? LOWER_TOP : 0;
  return (
    <Staff
      label={part.alt}
      width={520}
      padTop={1}
      padBottom={left ? 1 : 2.5}
      only={left ? "lower" : undefined}
      build={({ g, k }) => ({
        marks: true,
        extra: shown.map((t, i) => {
          const x = (FIRST_X + i * step) * k;
          const bar = i > 0 && Math.abs(t.start / barLen - Math.round(t.start / barLen)) < 1e-9;
          const ys = t.notes.map((midi) => noteG(noteName(midi), clef));
          const top = Math.min(...ys) - RING_Y;
          const height = Math.max(...ys) + RING_Y - top;
          return (
            <g key={first + i}>
              {bar ? <line className="lt-barline is-staff" x1={x - (step / 2) * k} x2={x - (step / 2) * k} y1={line * g} y2={(line + 4) * g} /> : null}
              {/* One ring round a whole chord: a ring on each note would overlap the next. */}
              {marks[first + i] === "now" ? (
                <rect className="sn-ring" x={x - RING_X * g} y={top * g} width={2 * RING_X * g} height={height * g} rx={RING_X * g} />
              ) : null}
            </g>
          );
        }),
        notes: shown.flatMap((t, i) =>
          t.notes.map((midi) => ({
            key: `${first + i}-${midi}`,
            note: noteName(midi),
            clef,
            x: (FIRST_X + i * step) * k,
            hand: left ? ("left" as const) : ("right" as const),
            open: marks[first + i] !== "done" && !(marks[first + i] === "now" && struck.includes(midi)),
          })),
        ),
      })}
    />
  );
}
