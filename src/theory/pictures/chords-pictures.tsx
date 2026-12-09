// The nine pictures of Chords (docs/theory/PAGES.md, page "Chords"). Every one is
// playable: the keys sound on the app's piano, and a pad plays its whole chord in
// one tick and holds those keys `pressed` for 600ms. A pad, or a segment, that is
// chosen lights its keys (`mark`); nothing is scored. Overlay coordinates have
// y = 0 at the top of the keys.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Segmented } from "../../v2/Segmented.tsx";
import { Canvas } from "../kit/Canvas.tsx";
import { drawBeats, type Pill } from "../kit/beats-draw.tsx";
import {
  BROKEN_BEAT_MS,
  BROKEN_ORDER,
  C,
  CFG,
  CM,
  ORDERS,
  SIX,
  SONG_BARS,
  TWO_HANDS_CHIPS,
  TWO_HANDS_MIDIS,
  chordById,
  skippedKeys,
  type ChordDef,
} from "../kit/chords-model.ts";
import { Keys, type KeysGeometry } from "../kit/Keys.tsx";
import { KEY_H, legibleSize, letterOf, midiOf, rangeOf, type KeyState } from "../kit/keys-model.ts";
import { handLegend, lineArrow, word } from "../kit/marks.tsx";
import { Pads, type PadDef } from "../kit/Pads.tsx";
import { useTheoryInput } from "../kit/TheoryInput.tsx";
import { useFlash } from "../kit/useFlash.ts";
import { useNarrow } from "../kit/useNarrow.ts";

type Picture = (alt: string) => ReactNode;

const C4_C5 = rangeOf("C4", "C5");
const C4_E5 = rangeOf("C4", "E5");
const C3_C5 = rangeOf("C3", "C5");
/** How long a pad's keys show `pressed`, in ms. */
const PAD_MS = 600;

const padOf = (c: ChordDef): PadDef => ({ id: c.id, symbol: c.symbol, spoken: c.spoken });
const marks = (midis: readonly number[]): Record<number, KeyState> => Object.fromEntries(midis.map((m) => [m, "mark" as KeyState]));

/** The chord a pad last played, and its keys held `pressed` for a moment. */
function useChordPads(first?: string) {
  const input = useTheoryInput();
  const [current, setCurrent] = useState<string | undefined>(first);
  const [lit, , litMany] = useFlash(PAD_MS);
  const play = (id: string, midis: readonly number[]) => {
    setCurrent(id);
    midis.forEach((m) => input?.play(m));
    litMany(midis);
  };
  return { current, lit, play };
}

/** Keys with their pads under them, as a column. */
function Column({ alt, children }: { alt: string; children: ReactNode }) {
  return (
    <div className="th-chordpic" role="group" aria-label={alt}>
      {children}
    </div>
  );
}

// ---- chords.what -------------------------------------------------------------------

function What({ alt }: { alt: string }) {
  const { current, lit, play } = useChordPads();
  return (
    <Column alt={alt}>
      <Keys playable label="Keys" range={C4_C5} states={marks(C.midis)} names={C.names} pressed={lit} />
      <Pads pads={[padOf(C)]} current={current} label="Chord pad" onPress={() => play(C.id, C.midis)} />
    </Column>
  );
}

// ---- chords.build ------------------------------------------------------------------

function Build({ alt }: { alt: string }) {
  const { current, lit, play } = useChordPads("C");
  const chosen = chordById(current ?? "C", CFG) ?? C;
  const skips = skippedKeys(chosen.midis);
  const states: Record<number, KeyState> = { ...marks(chosen.midis), ...Object.fromEntries(skips.map((m) => [m, "dim" as KeyState])) };
  return (
    <Column alt={alt}>
      <Keys
        playable
        label="Keys"
        range={C4_E5}
        top={30}
        states={states}
        names={chosen.names}
        pressed={lit}
        overlay={(g) => [
          ...chosen.midis.map((m) => word(`p${m}`, g.keyOf(m)?.cx ?? 0, -10, "play", { quiet: true, bounds: g.bounds })),
          ...skips.map((m) => word(`s${m}`, g.keyOf(m)?.cx ?? 0, -10, "skip", { quiet: true, bounds: g.bounds })),
        ]}
      />
      <Pads pads={CFG.map(padOf)} current={current} label="Chord pads" onPress={(id) => play(id, chordById(id, CFG)!.midis)} />
    </Column>
  );
}

// ---- chords.names ------------------------------------------------------------------

/** Each card shows its chord's own five white keys, so three fit across and the keys stay readable. */
const CARD_RANGES: Record<string, ReturnType<typeof rangeOf>> = {
  C: rangeOf("C4", "G4"),
  F: rangeOf("F4", "C5"),
  G: rangeOf("G4", "D5"),
};

function Names({ alt }: { alt: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const narrow = useNarrow(wrap);
  return (
    <div className="th-chordcards" ref={wrap} role="group" aria-label={alt} data-narrow={narrow || undefined}>
      {CFG.map((c) => (
        <div className="th-chordcard" key={c.id}>
          <div className="th-chordname">{c.symbol}</div>
          <Keys
            playable
            label={`Keys for ${c.spoken}`}
            range={CARD_RANGES[c.id]}
            states={marks(c.midis)}
            names={{ [c.midis[0]]: letterOf(c.midis[0]) }}
          />
        </div>
      ))}
    </div>
  );
}

// ---- chords.major-minor ------------------------------------------------------------

const MM = [C, CM] as const;

function MajorMinor({ alt }: { alt: string }) {
  const { current, lit, play } = useChordPads("C");
  const chosen = chordById(current ?? "C", MM) ?? C;
  const minor = chosen.id === "Cm";
  const e4 = midiOf("E4");
  const states: Record<number, KeyState> = { ...marks(chosen.midis), ...(minor ? { [e4]: "dim" as KeyState } : {}) };
  return (
    <Column alt={alt}>
      <Keys
        playable
        label="Keys"
        range={C4_C5}
        top={30}
        states={states}
        names={chosen.names}
        pressed={lit}
        overlay={(g: KeysGeometry) => {
          if (!minor) return null;
          const from = g.keyOf(e4)?.cx ?? 100;
          const black = g.keyOf(midiOf("D#4"))?.cx ?? 80;
          return [lineArrow("down", from, black + 3, -8), word("down-w", (from + black) / 2, -19, "down one key", { bounds: g.bounds })];
        }}
      />
      <Pads pads={MM.map(padOf)} current={current} label="Chord pads" onPress={(id) => play(id, chordById(id, MM)!.midis)} />
    </Column>
  );
}

// ---- chords.white-keys -------------------------------------------------------------

function WhiteKeys({ alt }: { alt: string }) {
  const { current, lit, play } = useChordPads("C");
  const chosen = chordById(current ?? "C", SIX) ?? C;
  return (
    <Column alt={alt}>
      <Keys playable label="Keys" range={C4_E5} states={marks(chosen.midis)} names={chosen.names} pressed={lit} />
      <Pads pads={SIX.map(padOf)} current={current} label="Chord pads" onPress={(id) => play(id, chordById(id, SIX)!.midis)} />
    </Column>
  );
}

// ---- chords.same-notes -------------------------------------------------------------

function SameNotes({ alt }: { alt: string }) {
  const input = useTheoryInput();
  const [value, setValue] = useState(ORDERS[0].id);
  const [lit, , litMany] = useFlash(PAD_MS);
  const order = ORDERS.find((o) => o.id === value) ?? ORDERS[0];
  return (
    <Column alt={alt}>
      <Keys
        playable
        label="Keys"
        range={C4_E5}
        states={marks(order.midis)}
        names={Object.fromEntries(order.midis.map((m) => [m, letterOf(m)]))}
        pressed={lit}
      />
      <div className="th-segwrap">
        <Segmented
          label="Order of the notes"
          value={value}
          segments={ORDERS.map((o) => ({ value: o.id, label: o.label }))}
          onChange={(id) => {
            const next = ORDERS.find((o) => o.id === id) ?? ORDERS[0];
            setValue(next.id);
            next.midis.forEach((m) => input?.play(m));
            litMany(next.midis);
          }}
        />
      </div>
    </Column>
  );
}

// ---- chords.two-hands, and fingers.chords ------------------------------------------

/** A low C for the left hand and C, E, G for the right, with finger chips and the two hand legends. */
export function TwoHandsKeys({ alt, playable, pressed, onPress }: { alt: string; playable?: boolean; pressed?: ReadonlySet<number>; onPress?: (m: number) => void }) {
  const names = Object.fromEntries(TWO_HANDS_MIDIS.map((m) => [m, letterOf(m)]));
  return (
    <Keys
      playable={playable}
      label={alt}
      range={C3_C5}
      bottom={48}
      states={marks(TWO_HANDS_MIDIS)}
      names={names}
      chips={TWO_HANDS_CHIPS}
      pressed={pressed}
      onPress={onPress}
      legible
      overlay={(g) => {
        const lowX = g.keyOf(TWO_HANDS_MIDIS[0])?.cx ?? 20;
        const eX = g.keyOf(midiOf("E4"))?.cx ?? 340;
        // C3 to C5 is 600 wide, so on a phone it is shrunk; the words are drawn larger to come out 13px.
        const fs = legibleSize(14, 13, g.scale);
        return [
          handLegend("left", lowX, KEY_H + 32, "left", "Left hand", g.bounds, fs),
          handLegend("right", eX, KEY_H + 32, "right", "Right hand", g.bounds, fs),
        ];
      }}
    />
  );
}

function TwoHands({ alt }: { alt: string }) {
  const { current, lit, play } = useChordPads();
  return (
    <Column alt={alt}>
      <TwoHandsKeys alt="Keys" playable pressed={lit} />
      <Pads pads={[padOf(C)]} current={current} label="Chord pad" onPress={() => play(C.id, TWO_HANDS_MIDIS)} />
    </Column>
  );
}

// ---- chords.broken -----------------------------------------------------------------

type Mode = "together" | "broken";
const NOTE_LETTER: Record<number, string> = Object.fromEntries(C.midis.map((m) => [m, letterOf(m)]));

/** The pills of the beat row: three stacked over beat 1 (G on top), or four in a row. */
function brokenPills(mode: Mode, lit: ReadonlySet<number>): Pill[] {
  if (mode === "together") {
    return C.midis.map((m, i) => ({ start: 0, len: 1, text: NOTE_LETTER[m], row: i, lit: lit.has(i) }));
  }
  return BROKEN_ORDER.map((m, i) => ({ start: i, len: 1, text: NOTE_LETTER[m], lit: lit.has(i) }));
}

function Broken({ alt }: { alt: string }) {
  const input = useTheoryInput();
  const [mode, setMode] = useState<Mode>("together");
  const [keys, setKeys] = useState<ReadonlySet<number>>(new Set());
  const [pills, setPills] = useState<ReadonlySet<number>>(new Set());
  const timers = useRef<number[]>([]);
  const clear = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };
  useEffect(() => clear, []);
  const at = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  const lightOff = () => {
    setKeys(new Set());
    setPills(new Set());
  };

  const choose = (next: Mode) => {
    clear();
    setMode(next);
    if (next === "together") {
      C.midis.forEach((m) => input?.play(m));
      setKeys(new Set(C.midis));
      setPills(new Set(C.midis.map((_, i) => i)));
      at(BROKEN_BEAT_MS, lightOff);
      return;
    }
    // One note a beat: the first now (inside the press), the rest on their beats.
    BROKEN_ORDER.forEach((m, i) => {
      const sound = () => {
        input?.play(m);
        setKeys(new Set([m]));
        setPills(new Set([i]));
      };
      if (i === 0) sound();
      else at(i * BROKEN_BEAT_MS, sound);
    });
    at(BROKEN_ORDER.length * BROKEN_BEAT_MS, lightOff);
  };

  return (
    <Column alt={alt}>
      <Keys playable label="Keys" range={C4_C5} states={marks(C.midis)} names={C.names} pressed={keys} />
      <div className="th-segwrap">
        <Segmented
          label="How the notes are played"
          value={mode}
          segments={[
            { value: "together", label: "Together" },
            { value: "broken", label: "Broken" },
          ]}
          onChange={choose}
        />
      </div>
      <Canvas
        label="Four beats"
        build={() => {
          const row = drawBeats({ beats: 4, numbers: true, pills: brokenPills(mode, pills) });
          return { node: row.node, width: row.width, height: row.height };
        }}
      />
    </Column>
  );
}

// ---- chords.song -------------------------------------------------------------------

function Song({ alt }: { alt: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const narrow = useNarrow(wrap);
  const { current, lit, play } = useChordPads("C");
  const chosen = chordById(current ?? "C", CFG) ?? C;
  return (
    <div className="th-chordpic th-songpic" ref={wrap} role="group" aria-label={alt} data-narrow={narrow || undefined}>
      <div className="th-songbars">
        {SONG_BARS.map((bar, i) => (
          <div className="th-songbar" key={i}>
            {bar.map((w, j) => (
              <span className="th-songword" key={j}>
                <span className="th-songchord">{w.chord ?? " "}</span>
                <span className="th-songtext">{w.text}</span>
              </span>
            ))}
          </div>
        ))}
      </div>
      <Pads pads={CFG.map(padOf)} current={current} label="Chord pads" onPress={(id) => play(id, chordById(id, CFG)!.midis)} />
      <Keys playable label="Keys" range={C4_E5} states={marks(chosen.midis)} names={chosen.names} pressed={lit} />
    </div>
  );
}

export const CHORDS_PICTURES: Record<string, Picture> = {
  "chords.what.pic": (alt) => <What alt={alt} />,
  "chords.build.pic": (alt) => <Build alt={alt} />,
  "chords.names.pic": (alt) => <Names alt={alt} />,
  "chords.major-minor.pic": (alt) => <MajorMinor alt={alt} />,
  "chords.white-keys.pic": (alt) => <WhiteKeys alt={alt} />,
  "chords.same-notes.pic": (alt) => <SameNotes alt={alt} />,
  "chords.two-hands.pic": (alt) => <TwoHands alt={alt} />,
  "chords.broken.pic": (alt) => <Broken alt={alt} />,
  "chords.song.pic": (alt) => <Song alt={alt} />,
};
