// The Play view's sheet-music strip: four bars of a grand staff above the piano,
// one bar per chord (or, for a tune, one bar of the score), so the player learns to
// read music without a word of it. Right hand on the treble clef, left hand on the bass clef (triangle = right, square =
// left, as on the keyboards). Every notehead takes its hand's colour and carries the
// finger number printed on its key; played notes fade, the note to play now is
// ringed (a block chord gets one outline round each hand's stack), and the page
// turns over after bar four. A bar is a button: tap to jump.
//
// On a phone the four bars wrap into two lines (systems) of two, like printed music,
// which roughly doubles the scale. The staff is drawn at a readable scale (line gap
// 9 px, 7 px on a phone) and scrolls sideways, keeping the current bar in view, when
// a page cannot fit at that scale. Songs that carry note lengths get open heads for
// long notes and space that follows the length (music/staff-bars.ts).
//
// Guide links (intro ruling 24): when `onGuide` is given, the hand marks open the
// Theory page "The staff" and each chord name opens "Chords" (music/guide-links.ts).
// They are real links, drawn after the bars (never inside a bar's button), so a tap
// on one does not also jump to the bar.
//
// Every number (which chords share a page, where each note sits, the scale, how tall
// the drawing must be so nothing is cut off) comes from music/staff-bars.ts, which is
// unit-tested; this file only measures its box and draws.

import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { guideLabel, guidePath, markHit, nameHit, type GuideTarget } from "../music/guide-links.ts";
import { prettify } from "../music/notes.ts";
import {
  barIndexOfStep,
  barLabel,
  barRanges,
  BARS_PER_PAGE,
  HEAD_RX,
  HEAD_RY,
  LEDGER_HALF,
  pageStart,
  planPage,
  PHONE_BARS_PER_PAGE,
  PHONE_MAX_PX,
  RING_R,
  stepYs,
  verticalExtent,
  type PlacedColumn,
  type PlacedNote,
  type System,
} from "../music/staff-bars.ts";
import { BASS_BOTTOM_Y, BASS_TOP_Y, LINE_GAP, TREBLE_TOP_Y } from "../music/staff.ts";
import type { VoicedStep } from "../music/types.ts";

const STAFF_X0 = 8;
const MARK_X = 21;
const TREBLE_MID_Y = TREBLE_TOP_Y + 2 * LINE_GAP;
const BASS_MID_Y = BASS_TOP_Y + 2 * LINE_GAP;

const staffLines = (topY: number) => [0, 1, 2, 3, 4].map((i) => topY + i * LINE_GAP);

/** Width in px of the staff's box, and whether the screen is a phone (two systems). */
function useBox(ref: React.RefObject<HTMLDivElement | null>): { width: number; phone: boolean } {
  const [width, setWidth] = useState(0);
  const [phone, setPhone] = useState(() => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(`(max-width: ${PHONE_MAX_PX}px)`).matches : false));
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => setWidth(el.clientWidth)) : null;
    ro?.observe(el);
    const mq = window.matchMedia?.(`(max-width: ${PHONE_MAX_PX}px)`);
    const onMq = () => setPhone(!!mq?.matches);
    mq?.addEventListener?.("change", onMq);
    return () => {
      ro?.disconnect();
      mq?.removeEventListener?.("change", onMq);
    };
  }, [ref]);
  return { width, phone };
}

interface BarStaffProps {
  /** The steps being played (block chords, broken notes, or a figure). */
  steps: VoicedStep[];
  /** Steps that make one chord: >1 only with Broken chords on. */
  perChord: number;
  /** Figure songs: one bar per harmony card instead of per chord. */
  grouped: boolean;
  /** The step the playhead is on. */
  activeStep: number;
  /** Print each note's finger number (the Play view's Fingering setting). */
  fingering: boolean;
  /** Jump the playhead to a step. */
  onSelect: (step: number) => void;
  /** The A-B loop, in chord units (steps / perChord), as the player stores it. */
  loop?: { start: number; end: number } | null;
  /**
   * Lay the page out as a phone does (two bars to a line, a smaller line gap) whatever
   * the screen, for a small picture of the staff that must fit its box (Theory).
   * Play leaves it unset: the screen decides.
   */
  phone?: boolean;
  /**
   * Make the hand marks and chord names links to the guide; called with where the
   * link goes. Unset (Theory's pictures): they stay plain drawing.
   */
  onGuide?: (target: GuideTarget) => void;
}

export const BarStaff = memo(function BarStaff({ steps, perChord, grouped, activeStep, fingering, onSelect, loop, phone: phoneProp, onGuide }: BarStaffProps) {
  const ranges = useMemo(() => barRanges(steps, perChord, grouped), [steps, perChord, grouped]);
  // Height for the whole song, so the drawing does not jump when the page turns.
  const extent = useMemo(() => verticalExtent(stepYs(steps)), [steps]);
  const barIdx = barIndexOfStep(ranges, activeStep);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const { width: boxPx, phone: screenIsPhone } = useBox(wrapRef);
  const phone = phoneProp ?? screenIsPhone;
  // Play on a phone shows one line of two bars, so the keys below fit on the screen.
  // A set `phone` (Theory's small pictures) keeps the full four-bar page.
  const perPage = phoneProp === undefined && screenIsPhone ? PHONE_BARS_PER_PAGE : BARS_PER_PAGE;
  const first = pageStart(barIdx, perPage);
  // Before the first measurement assume a comfortable desktop box.
  const avail = boxPx > 0 ? boxPx : 1000;
  const plan = useMemo(() => planPage(steps, ranges, first, extent, avail, phone, perPage), [steps, ranges, first, extent, avail, phone, perPage]);
  const page = plan.layout;

  // A wide page scrolls; keep the current bar in view. A bar wider than the box
  // (Moonlight's first bar on a phone) would lose its start, the hand marks and the
  // first note if centred, so it follows the current note instead, a quarter of the
  // way in from the left.
  useEffect(() => {
    const wrap = wrapRef.current;
    const el = wrap?.querySelector(".bs-bar.is-current");
    if (!wrap || !el || wrap.scrollWidth <= wrap.clientWidth) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const w = wrap.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    let target = b.left - w.left - (w.width - b.width) / 2;
    if (b.width > w.width) {
      const note = el.querySelector(".sn-col.is-now")?.getBoundingClientRect();
      target = note ? note.left - w.left - w.width / 4 : b.left - w.left;
    }
    wrap.scrollTo({ left: Math.max(0, wrap.scrollLeft + target), behavior: reduce ? "auto" : "smooth" });
  }, [barIdx, first, plan.widthPx, activeStep]);

  const last = page.bars[page.bars.length - 1];
  const nowName = steps[Math.min(activeStep, steps.length - 1)]?.name ?? "";
  const label = last
    ? `Grand staff, bars ${page.bars[0].index + 1} to ${last.index + 1} of ${ranges.length}.${nowName ? ` Now: ${prettify(nowName)}.` : ""}`
    : "Grand staff";
  const svgStyle = {
    width: Math.round(plan.widthPx),
    "--sn-finger": `${page.fingerFont}px`,
    "--sn-acc": `${page.accFont}px`,
  } as CSSProperties;

  return (
    <div className="bar-staff" ref={wrapRef}>
      {last ? (
        <svg className="bs-svg" viewBox={`0 ${page.top} ${page.width} ${page.totalHeight}`} role="group" aria-label={label} style={svgStyle}>
          {page.systems.map((sys, i) => (
            <SystemView
              key={i}
              sys={sys}
              top={page.top}
              height={page.height}
              nameY={page.nameY}
              total={ranges.length}
              barIdx={barIdx}
              activeStep={activeStep}
              fingering={fingering}
              fingerFont={page.fingerFont}
              accFont={page.accFont}
              onSelect={onSelect}
              loop={loop ?? null}
              perChord={perChord}
              onGuide={onGuide}
            />
          ))}
        </svg>
      ) : null}
    </div>
  );
});

function SystemView({
  sys,
  top,
  height,
  nameY,
  total,
  barIdx,
  activeStep,
  fingering,
  fingerFont,
  accFont,
  onSelect,
  loop,
  perChord,
  onGuide,
}: {
  sys: System;
  top: number;
  height: number;
  nameY: number;
  total: number;
  barIdx: number;
  activeStep: number;
  fingering: boolean;
  fingerFont: number;
  accFont: number;
  onSelect: (step: number) => void;
  loop: { start: number; end: number } | null;
  perChord: number;
  onGuide?: (target: GuideTarget) => void;
}) {
  const right = sys.bars[sys.bars.length - 1].x1;
  const markPath = (
    <path
      className="sn-mark-right"
      d={`M${MARK_X - 6} ${TREBLE_MID_Y + 5} L${MARK_X + 6} ${TREBLE_MID_Y + 5} L${MARK_X} ${TREBLE_MID_Y - 6} Z`}
      aria-hidden="true"
    />
  );
  const markRect = <rect className="sn-mark-left" x={MARK_X - 5} y={BASS_MID_Y - 5} width={10} height={10} aria-hidden="true" />;
  return (
    <g transform={`translate(0 ${sys.offsetY})`}>
      <line className="sn-brace" x1={4} x2={4} y1={TREBLE_TOP_Y} y2={BASS_BOTTOM_Y} />
      {[TREBLE_TOP_Y, BASS_TOP_Y].flatMap((t) =>
        staffLines(t).map((y) => <line key={`l${y}`} className="sn-line" x1={STAFF_X0} x2={right} y1={y} y2={y} />),
      )}
      <line className="sn-bar" x1={STAFF_X0} x2={STAFF_X0} y1={TREBLE_TOP_Y} y2={BASS_BOTTOM_Y} />
      {/* Hand markers stand in for clefs: triangle = right hand, square = left. */}
      {onGuide ? (
        <>
          <GuideLink target={STAFF_TARGET} label={guideLabel(STAFF_TARGET)} hit={markHit(TREBLE_MID_Y)} kind="mark" onGuide={onGuide}>
            {markPath}
            <line className="bs-guide-ul" x1={MARK_X - 7} x2={MARK_X + 7} y1={TREBLE_MID_Y + 9} y2={TREBLE_MID_Y + 9} />
          </GuideLink>
          <GuideLink target={STAFF_TARGET} label={guideLabel(STAFF_TARGET)} hit={markHit(BASS_MID_Y)} kind="mark" onGuide={onGuide}>
            {markRect}
            <line className="bs-guide-ul" x1={MARK_X - 7} x2={MARK_X + 7} y1={BASS_MID_Y + 9} y2={BASS_MID_Y + 9} />
          </GuideLink>
        </>
      ) : (
        <>
          {markPath}
          {markRect}
        </>
      )}

      {sys.bars.map((bar) => {
        const isCurrent = bar.index === barIdx;
        const jump = () => onSelect(bar.range.start);
        // The loop is stored in chord units; a bar spans steps.
        const inLoop = !!loop && Math.floor(bar.range.start / perChord) <= loop.end && Math.floor(bar.range.end / perChord) >= loop.start;
        return (
          <g
            // Keyed by its slot on the page (pages start at a multiple of 4), so a
            // focused bar stays focused when the page turns instead of dropping to <body>.
            key={bar.index % 4}
            className={isCurrent ? "bs-bar is-current" : "bs-bar"}
            role="button"
            tabIndex={0}
            aria-label={barLabel(bar, total, prettify(bar.name))}
            aria-current={isCurrent ? "true" : undefined}
            onClick={(e) => {
              jump();
              // A pointer tap must not leave the bar focused: Space steps the song
              // (PlayView listens on window) and a focused bar would swallow it.
              if (e.detail > 0) (e.currentTarget as SVGGElement).blur();
            }}
            onKeyDown={(e) => {
              // Enter jumps; Space is left to step the song, as everywhere else in Play.
              if (e.key === "Enter") {
                e.preventDefault();
                jump();
              }
            }}
          >
            <rect className="bs-hit" x={bar.x0} y={top} width={bar.x1 - bar.x0} height={height} rx={4} />
            {inLoop ? <line className="bs-loop" x1={bar.x0 + 3} x2={bar.x1 - 3} y1={top + height - 2} y2={top + height - 2} /> : null}
            <line className="sn-bar" x1={bar.x1} x2={bar.x1} y1={TREBLE_TOP_Y} y2={BASS_BOTTOM_Y} />
            {onGuide
              ? null
              : bar.names.map((n) => (
                  <text key={n.x} className="sn-name" x={n.x} y={nameY} textAnchor="middle">
                    {prettify(n.text)}
                  </text>
                ))}
            {bar.columns.map((col) => {
              const state = col.step < activeStep ? "done" : col.step === activeStep ? "now" : "next";
              const stacked = new Set(col.outlines.map((o) => o.hand));
              return (
                <g key={col.step} className={`sn-col is-${state}`}>
                  {state === "now"
                    ? col.outlines.map((o) => (
                        <rect key={o.hand} className="sn-ring sn-outline" x={o.x} y={o.y} width={o.width} height={o.height} rx={o.r} />
                      ))
                    : null}
                  {col.notes.map((n) => (
                    <Note
                      key={`${n.hand}${n.pitch}`}
                      n={n}
                      col={col}
                      ring={state === "now" && !stacked.has(n.hand)}
                      fingering={fingering}
                      fingerFont={fingerFont}
                      accFont={accFont}
                    />
                  ))}
                </g>
              );
            })}
          </g>
        );
      })}
      {/* Chord names as links, after every bar so they sit on top of the bar's own target. */}
      {onGuide
        ? sys.bars.flatMap((bar) =>
            bar.names.map((n, i) => {
              const name = prettify(n.text);
              const target: GuideTarget = { kind: "chord", name };
              const hit = nameHit(name, n.x, nameY, bar.x0, bar.x1, bar.names[i - 1]?.x, bar.names[i + 1]?.x);
              return (
                <GuideLink key={`${bar.index}-${n.x}`} target={target} label={guideLabel(target)} hit={hit} kind="name" current={bar.index === barIdx} onGuide={onGuide}>
                  <text className="sn-name" x={n.x} y={nameY} textAnchor="middle">
                    {name}
                  </text>
                </GuideLink>
              );
            }),
          )
        : null}
    </g>
  );
}

const STAFF_TARGET: GuideTarget = { kind: "staff" };

// One guide link: a real anchor (keyboard focusable, Enter opens it, a modified click
// opens a new tab) whose invisible rectangle is the tap target. The click is stopped
// here so it can never reach a bar's own jump.
function GuideLink({
  target,
  label,
  hit,
  kind,
  current,
  onGuide,
  children,
}: {
  target: GuideTarget;
  label: string;
  hit: { x: number; y: number; width: number; height: number };
  kind: "mark" | "name";
  current?: boolean;
  onGuide: (target: GuideTarget) => void;
  children: ReactNode;
}) {
  return (
    <a
      className={`bs-guide bs-guide-${kind}${current ? " is-current" : ""}`}
      href={guidePath(target)}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        onGuide(target);
        // As on a bar: a pointer tap must not leave a link focused over Space.
        if (e.detail > 0) e.currentTarget.blur();
      }}
    >
      <rect className="bs-guide-hit" x={hit.x} y={hit.y} width={hit.width} height={hit.height} rx={4} />
      {children}
    </a>
  );
}

// Sharps and flats sit in their own column left of the heads; finger numbers in a
// clear column right of them, outside the ring (the lower head of a second keeps its
// number on the left, so it does not run into the nudged head). All three columns are
// worked out in staff-bars.ts, which also keeps them off the neighbouring columns.
function Note({
  n,
  col,
  ring,
  fingering,
  fingerFont,
  accFont,
}: {
  n: PlacedNote;
  col: PlacedColumn;
  ring: boolean;
  fingering: boolean;
  fingerFont: number;
  accFont: number;
}) {
  const cx = col.x + n.dx;
  const onRight = n.fingerSide === "right";
  return (
    <g className={`sn-note sn-${n.hand}`}>
      {n.ledgers.map((ly) => (
        <line key={ly} className="sn-ledger" x1={cx - LEDGER_HALF} x2={cx + LEDGER_HALF} y1={ly} y2={ly} />
      ))}
      {ring ? <circle className="sn-ring" cx={cx} cy={n.y} r={RING_R} /> : null}
      {n.accidental ? (
        <text className="sn-acc" x={col.accX} y={n.y + accFont * 0.36} textAnchor="end">
          {n.accidental}
        </text>
      ) : null}
      <ellipse className={n.open ? "sn-head sn-open" : "sn-head"} cx={cx} cy={n.y} rx={HEAD_RX} ry={HEAD_RY} transform={`rotate(-18 ${cx} ${n.y})`} />
      {fingering && n.finger >= 1 ? (
        <text
          className="sn-finger"
          x={onRight ? col.fingerRightX : col.fingerLeftX}
          y={n.y + fingerFont * 0.35}
          textAnchor={onRight ? "start" : "end"}
        >
          {n.finger}
        </text>
      ) : null}
    </g>
  );
}
