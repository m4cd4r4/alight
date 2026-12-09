// The All chords grid: every chord as a small left+right hand visual, so you can
// see the whole song at a glance. A 4-across grid that takes over the stage
// (scrolls down). (The Play view's own overview is the 4-bar staff, BarStaff.tsx.)
// Cells are buttons: tapping one jumps the playhead there. The active chord is
// highlighted and scrolled into view as playback moves; the first and last carry
// Start / End tags so the loop has a visible beginning and end.
//
// Each cell holds its two keyboards: the key width is worked out from how many keys
// the two windows have and the cell's own width (see --mini-whites in play.css), so
// a wide window (a melody song) shrinks the keys instead of spilling out of the card.
//
// Figure songs (an arpeggio played one note at a time) would otherwise produce a
// card per note - 24 near-identical "C#m" cells. So their cards are grouped: a
// run of strikes sharing a harmony collapses into one chord card (see stripCards).

import { memo, useEffect, useMemo, useRef, type CSSProperties, type Ref } from "react";
import { stripCards } from "../music/figure.ts";
import { LEFT_HAND, RIGHT_HAND, type HandRange } from "../music/hand-ranges.ts";
import { prettify } from "../music/notes.ts";
import type { VoicedNote, VoicedStep } from "../music/types.ts";
import { Keyboard } from "./Keyboard.tsx";
import { whiteKeysInRange } from "./keyboard-geometry.ts";

const EMPTY: VoicedNote[] = [];

interface ChordStripProps {
  steps: VoicedStep[];
  activeIndex: number;
  onSelect: (index: number) => void;
  showLyrics: boolean;
  lyricFor?: (index: number) => string | undefined;
  loop?: { start: number; end: number } | null;
  /** Figure songs collapse a run of same-harmony strikes into one chord card. */
  grouped?: boolean;
  /** Keyboard windows for the mini keyboards; a note-sequence song widens them. */
  leftRange?: HandRange;
  rightRange?: HandRange;
}

// memo: the Play view re-renders for reasons the strip does not show (a lit mic
// key, a lyric line, the count-in beat), and every card draws two keyboards.
// The caller passes stable steps, onSelect and lyricFor so this skips those.
export const ChordStrip = memo(function ChordStrip({ steps, activeIndex, onSelect, showLyrics, lyricFor, loop, grouped, leftRange = LEFT_HAND, rightRange = RIGHT_HAND }: ChordStripProps) {
  const activeRef = useRef<HTMLButtonElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);

  // One card per chord (chord songs) or per harmony run (figure songs).
  const cards = useMemo(() => stripCards(steps, !!grouped), [steps, grouped]);
  const activeCard = cards.findIndex((c) => activeIndex >= c.startIndex && activeIndex <= c.endIndex);

  // lyricFor returns this card's share of the line: a per-bar slice for timed
  // songs (a 2-bar line splits across its bars), or the whole line for manual
  // songs. The dedup below blanks consecutive repeats so a manual full-line
  // isn't reprinted under every chord it covers.
  const lyrics = useMemo(
    () => (showLyrics && lyricFor ? cards.map((c) => lyricFor(c.startIndex)) : []),
    [cards, showLyrics, lyricFor],
  );

  // Keep the current chord visible as it advances. Scroll only this container:
  // scrollIntoView also scrolls the page, which on a phone pushed the whole Play
  // view ~120px on load and hid the title under the transport pill. Smooth
  // behaviour is imperative, so honour reduced-motion here.
  useEffect(() => {
    const box = boxRef.current;
    const el = activeRef.current;
    if (!box || !el) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const b = box.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const left = r.left < b.left ? r.left - b.left : r.right > b.right ? r.right - b.right : 0;
    const top = r.top < b.top ? r.top - b.top : r.bottom > b.bottom ? r.bottom - b.bottom : 0;
    if (left || top) box.scrollBy({ left, top, behavior: reduce ? "auto" : "smooth" });
  }, [activeCard]);

  const last = cards.length - 1;
  // Keys across the two hands, for the cell's key-width maths.
  const whites = whiteKeysInRange(leftRange.start, leftRange.end).length + whiteKeysInRange(rightRange.start, rightRange.end).length;

  return (
    <div ref={boxRef} className="chord-strip is-grid" role="group" aria-label="All chords in this song">
      {cards.map((card, i) => {
        const isActive = i === activeCard;
        // Print this bar's slice; blank a consecutive repeat (manual full-line)
        // with a height-preserving placeholder so the cards stay the same height.
        const lyric = lyrics[i] && (i === 0 || lyrics[i] !== lyrics[i - 1]) ? lyrics[i] : undefined;
        return (
          <MiniCard
            key={card.startIndex}
            card={card}
            n={i + 1}
            count={cards.length}
            isActive={isActive}
            inLoop={!!loop && card.startIndex <= loop.end && card.endIndex >= loop.start}
            lyric={showLyrics ? lyric ?? " " : undefined}
            isEnd={i === last}
            leftRange={leftRange}
            rightRange={rightRange}
            whites={whites}
            onSelect={onSelect}
            activeRef={isActive ? activeRef : undefined}
          />
        );
      })}
    </div>
  );
});

type Card = ReturnType<typeof stripCards>[number];

interface MiniCardProps {
  card: Card;
  n: number;
  count: number;
  isActive: boolean;
  inLoop: boolean;
  /** The lyric slice to print, or undefined when lyrics are hidden. */
  lyric?: string;
  isEnd: boolean;
  leftRange: HandRange;
  rightRange: HandRange;
  whites: number;
  onSelect: (index: number) => void;
  activeRef?: Ref<HTMLButtonElement>;
}

// memo: a full song repeats its progression once per verse (Greensleeves has 216
// cards, two keyboards each). A chord change re-renders only the two cards whose
// isActive flipped, not every card.
const MiniCard = memo(function MiniCard({ card, n, count, isActive, inLoop, lyric, isEnd, leftRange, rightRange, whites, onSelect, activeRef }: MiniCardProps) {
  const cls = ["mini-chord"];
  if (isActive) cls.push("is-active");
  if (inLoop) cls.push("in-loop");
  return (
    <button
      type="button"
      ref={activeRef}
      className={cls.join(" ")}
      aria-current={isActive ? "true" : undefined}
      aria-label={`Chord ${n} of ${count}: ${card.name}`}
      onClick={() => onSelect(card.startIndex)}
    >
      {lyric !== undefined && <span className="mini-chord-lyric">{lyric}</span>}
      <span className="mini-chord-head">
        {count > 1 && n === 1 && <span className="chord-tag is-start">Start</span>}
        <span className="mini-chord-name">{prettify(card.name)}</span>
        {count > 1 && isEnd && <span className="chord-tag is-end">End</span>}
      </span>
      <span className="mini-chord-hands" style={{ "--mini-whites": whites } as CSSProperties}>
        <Keyboard hand="left" startNote={leftRange.start} endNote={leftRange.end} nowNotes={card.left} nextNotes={EMPTY} size="xs" showFingering={false} />
        <Keyboard hand="right" startNote={rightRange.start} endNote={rightRange.end} nowNotes={card.right} nextNotes={EMPTY} size="xs" showFingering={false} />
      </span>
    </button>
  );
});
