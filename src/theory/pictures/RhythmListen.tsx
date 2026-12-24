// The rhythm pictures that can be heard. Each has a quiet button; pressing it plays
// the picture on the app's piano and metronome, on the clock the lessons use
// (useRun). The beat being counted ticks and the note sounding brightens. One
// picture plays at a time (takeTurn), and pressing its button again stops it.

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { COPY } from "../../lessons/course/copy.ts";
import { useRun, type RunSpec } from "../../lessons/course/useRun.ts";
import { PauseIcon, PlayIcon } from "../../v2/icons.tsx";
import { drawBeats, type Pill } from "../kit/beats-draw.tsx";
import { Canvas, type Drawing } from "../kit/Canvas.tsx";
import { drawStaff } from "../kit/staff-draw.tsx";
import { dottedShapes, rhythmLengths } from "./rhythm-lengths.tsx";
import { countInRow, countingRows, speedRows } from "./rhythm-pictures-draw.tsx";
import {
  COUNT_IN_SCORE,
  COUNTING_SCORE,
  FAST_SCORE,
  LENGTHS_SCORE,
  LONDON,
  LONG_SHORT_PAD,
  NOTE_CARDS,
  SLOW_SCORE,
  TUNES,
  longShortWidth,
  scoreOf,
  soundingAt,
  tickAt,
  type TuneRow,
} from "./rhythm-models.ts";
import { takeTurn } from "./turns.ts";

/** Where the playing has got to, in beats, or null when nothing plays. */
type At = number | null;

interface Listen {
  /** The name of what is playing or loading. */
  on: string | null;
  at: At;
  failed: boolean;
  toggle: (name: string, score: Omit<RunSpec, "onDone">) => void;
}

function useListen(): Listen {
  const run = useRun();
  const { start, stop, state } = run;
  const [name, setName] = useState<string | null>(null);
  const on = state === "idle" ? null : name;
  useEffect(() => stop, [stop]);
  const toggle = useCallback(
    (next: string, score: Omit<RunSpec, "onDone">) => {
      if (on === next) {
        stop();
        return;
      }
      takeTurn(stop);
      setName(next);
      start(score);
    },
    [on, start, stop],
  );
  return { on, at: state === "running" ? run.pos : null, failed: run.loadError, toggle };
}

function HearButton({ on, onClick, label, children }: { on: boolean; onClick: () => void; label?: string; children: ReactNode }) {
  return (
    <button type="button" className="th-hear" aria-pressed={on} aria-label={label} onClick={onClick}>
      {on ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
      {children}
    </button>
  );
}

const Failed = ({ show }: { show: boolean }) =>
  show ? (
    <p className="th-hear-note" role="status">
      {COPY.loadError}
    </p>
  ) : null;

/** One button over one picture. */
function OneScore({ alt, score, build }: { alt: string; score: Omit<RunSpec, "onDone">; build: (at: At, narrow: boolean) => Drawing }) {
  const { on, at, failed, toggle } = useListen();
  return (
    <div className="th-listen">
      <Canvas label={alt} build={(narrow) => build(at, narrow)} />
      <HearButton on={on !== null} onClick={() => toggle("it", score)}>
        Listen
      </HearButton>
      <Failed show={failed} />
    </div>
  );
}

export const RhythmCounting = ({ alt }: { alt: string }) => <OneScore alt={alt} score={COUNTING_SCORE} build={(at, narrow) => countingRows(tickAt(at), narrow)} />;
export const RhythmLengths = ({ alt }: { alt: string }) => <OneScore alt={alt} score={LENGTHS_SCORE} build={(at) => rhythmLengths(at)} />;
/** The four counted beats are the run's own count-in, before beat 0. */
export const RhythmCountIn = ({ alt }: { alt: string }) => <OneScore alt={alt} score={COUNT_IN_SCORE} build={(at) => countInRow(at === null ? null : at + 4)} />;

const lit = (pills: readonly Pill[], at: At): Pill[] => pills.map((p) => ({ ...p, lit: soundingAt(p, at) }));

function drawTune(row: TuneRow, at: At, width: number): Drawing {
  const r = drawBeats({ beats: row.beats, cell: row.cell, numbers: true, pills: lit(row.pills, at), ticking: tickAt(at) }, LONG_SHORT_PAD, 0);
  return { node: r.node, width, height: r.height };
}

function Tune({ row, listen, width }: { row: TuneRow; listen: Listen; width: number }) {
  const on = listen.on === row.title;
  return (
    <div className="th-tune" style={{ maxWidth: width }}>
      <HearButton on={on} label={`Hear ${row.title}`} onClick={() => listen.toggle(row.title, scoreOf(row))}>
        {row.title}
      </HearButton>
      <Canvas label={row.title} build={() => drawTune(row, on ? listen.at : null, width)} />
    </div>
  );
}

export function RhythmLongShort({ alt }: { alt: string }) {
  const listen = useListen();
  return (
    <div className="th-listen" role="group" aria-label={alt}>
      {TUNES.map((t) => (
        <Tune key={t.title} row={t} listen={listen} width={longShortWidth()} />
      ))}
      <Failed show={listen.failed} />
    </div>
  );
}

export function RhythmDotted({ alt }: { alt: string }) {
  const listen = useListen();
  return (
    <div className="th-listen" role="group" aria-label={alt}>
      <Canvas label={alt} build={dottedShapes} />
      <Tune row={LONDON} listen={listen} width={LONDON.width + 2 * LONG_SHORT_PAD} />
      <Failed show={listen.failed} />
    </div>
  );
}

export function RhythmSpeed({ alt }: { alt: string }) {
  const { on, at, failed, toggle } = useListen();
  return (
    <div className="th-listen">
      <Canvas label={alt} build={() => speedRows(on === "slow" ? tickAt(at) : null, on === "fast" ? tickAt(at) : null)} />
      <div className="th-hear-row">
        <HearButton on={on === "slow"} onClick={() => toggle("slow", SLOW_SCORE)}>
          Slow
        </HearButton>
        <HearButton on={on === "fast"} onClick={() => toggle("fast", FAST_SCORE)}>
          Fast
        </HearButton>
      </div>
      <Failed show={failed} />
    </div>
  );
}

const CARD_W = 160;
const CARD_H = 84;

/** rhythm.note: four cards, two by two: high, low, long, short. Each is a button that plays what it shows. */
export function RhythmNote({ alt }: { alt: string }) {
  const { on, failed, toggle } = useListen();
  return (
    <div className="th-listen" role="group" aria-label={alt}>
      <div className="th-notecards">
        {NOTE_CARDS.map((c) => {
          const wide = c.len * 44 - 8;
          return (
            <button key={c.word} type="button" className="th-notecard" aria-pressed={on === c.word} aria-label={`Hear a ${c.word} note`} onClick={() => toggle(c.word, c.score)}>
              <svg viewBox={`0 0 ${CARD_W} ${CARD_H}`} aria-hidden="true" focusable="false">
                {c.staff ? (
                  <g transform="translate(0 14)">{drawStaff({ g: 14, x0: 20, x1: 140, notes: [{ key: "n", note: c.staff, clef: "treble", x: 80, hand: "right" }] })}</g>
                ) : (
                  <rect className="th-pill" x={(CARD_W - wide) / 2} y={(CARD_H - 28) / 2} width={wide} height={28} rx={14} />
                )}
              </svg>
              <span>{c.word}</span>
            </button>
          );
        })}
      </div>
      <Failed show={failed} />
    </div>
  );
}
