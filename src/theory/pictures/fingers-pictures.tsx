// The eight pictures of Finger numbers (docs/theory/PAGES.md, page "Finger
// numbers"). fingers.right-hand, fingers.left-hand and fingers.moving are playable:
// the keys sound on the app's piano, and on the two hand pictures a pressed key
// grows its fingertip badge to 1.2 for 300ms and each badge is a button that plays
// its key. The measurements are in fingers-model.ts; overlay coordinates have y = 0
// at the top of the keys.

import { useId, useRef, type ReactNode } from "react";
import { Keyboard } from "../../components/Keyboard.tsx";
import type { Hand } from "../../hero/keys.ts";
import { Canvas, type Drawing } from "../kit/Canvas.tsx";
import { Badge, badgeList, HandShape } from "../kit/Hand.tsx";
import { FINGERS_LEFT, FINGERS_UP } from "../kit/hands-model.ts";
import { Keys, type KeysGeometry } from "../kit/Keys.tsx";
import { KEY_H, letterOf, midiOf, rangeOf, spokenKey, type KeyState } from "../kit/keys-model.ts";
import { arcArrow, handLegend, underBracket, word } from "../kit/marks.tsx";
import { Staff } from "../kit/Staff.tsx";
import { useTheoryInput } from "../kit/TheoryInput.tsx";
import { reducedMotion, useFlash } from "../kit/useFlash.ts";
import { useNarrow } from "../kit/useNarrow.ts";
import { CalloutBox, type Callout } from "./BarStaffPicture.tsx";
import { TwoHandsKeys } from "./chords-pictures.tsx";
import { bothModel, movingModel, numbersModel, SHAPE_H, SHAPE_W, shapeModel, whereStaffModel } from "./fingers-model.ts";

type Picture = (alt: string) => ReactNode;

const guide = (key: string, l: { x1: number; y1: number; x2: number; y2: number }, dotted = false): ReactNode => (
  <line key={key} className={dotted ? "th-guide th-guide--dotted" : "th-guide"} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} />
);

// ---- fingers.numbers ---------------------------------------------------------------

function numbers(): Drawing {
  const m = numbersModel();
  return {
    width: m.width,
    height: m.height,
    node: (
      <>
        <HandShape hand="right" x={m.hand.x} y={m.hand.y} />
        {guide("tl", m.thumb.line)}
        {guide("pl", m.pinky.line)}
        {badgeList("right", m.hand.x, m.hand.y).map((b) => (
          <Badge key={b.n} hand="right" cx={b.x} cy={b.y} n={b.n} />
        ))}
        {word("thumb", m.thumb.label.x, m.thumb.y, m.thumb.label.text, { bounds: [0, m.width] })}
        {word("pinky", m.pinky.label.x, m.pinky.y, m.pinky.label.text, { anchor: "start" })}
      </>
    ),
  };
}

// ---- fingers.both-hands ------------------------------------------------------------

function bothHands(): Drawing {
  const m = bothModel();
  return {
    width: m.width,
    height: m.height,
    node: (
      <>
        {(["left", "right"] as const).map((hand) => {
          const at = m[hand];
          return (
            <g key={hand}>
              <HandShape hand={hand} x={at.x} y={at.y} />
              {badgeList(hand, at.x, at.y).map((b) => (
                <Badge key={b.n} hand={hand} cx={b.x} cy={b.y} n={b.n} />
              ))}
              {handLegend(`lg-${hand}`, at.centre, m.legendY, hand, hand === "left" ? "Left hand" : "Right hand", [0, m.width])}
            </g>
          );
        })}
      </>
    ),
  };
}

// ---- fingers.right-hand, fingers.left-hand -----------------------------------------

/** The five keys under a hand in C position, low key first, and the finger on each. */
const POSITION = {
  right: { range: rangeOf("C4", "C5"), keys: ["C4", "D4", "E4", "F4", "G4"].map(midiOf), fingers: FINGERS_UP, x: 57 },
  left: { range: rangeOf("C3", "C4"), keys: ["C3", "D3", "E3", "F3", "G3"].map(midiOf), fingers: FINGERS_LEFT, x: 23 },
} as const;

/** Where the hand's palm top sits above the keys: the tallest finger just under the top of a 170 band. */
const HAND_TOP = -62;

function HandOnKeys({ alt, hand }: { alt: string; hand: Hand }) {
  const input = useTheoryInput();
  const clip = useId();
  const pos = POSITION[hand];
  const [grown, grow] = useFlash(300);
  const [lit, light] = useFlash(400);
  const keyOfFinger = (n: number) => pos.keys[pos.fingers.indexOf(n)];
  const states = Object.fromEntries(pos.keys.map((m) => [m, "mark" as KeyState]));
  const names = Object.fromEntries(pos.keys.map((m) => [m, letterOf(m)]));
  const chips = Object.fromEntries(pos.keys.map((m, i) => [m, pos.fingers[i]]));

  return (
    <Keys
      playable
      label={alt}
      range={pos.range}
      top={170}
      bottom={hand === "left" ? 36 : 0}
      states={states}
      names={names}
      chips={chips}
      pressed={lit}
      onPress={(m) => grow(m)}
      overlay={(g: KeysGeometry) => {
        const badges = badgeList(hand, pos.x, HAND_TOP);
        return (
          <>
            <defs>
              <clipPath id={clip}>
                <rect x={-200} y={-400} width={g.width + 400} height={398} />
              </clipPath>
            </defs>
            <g clipPath={`url(#${clip})`}>
              <HandShape hand={hand} x={pos.x} y={HAND_TOP} />
            </g>
            {badges.map((b) => {
              const key = g.keyOf(keyOfFinger(b.n));
              return key ? guide(`l${b.n}`, { x1: b.x, y1: b.y, x2: key.cx, y2: -3 }, true) : null;
            })}
            {badges.map((b) => {
              const midi = keyOfFinger(b.n);
              const grows = grown.has(midi) && !reducedMotion();
              return (
                <g
                  key={`b${b.n}`}
                  className="th-hit th-notebtn"
                  role="button"
                  tabIndex={0}
                  aria-label={`Finger ${b.n}, plays ${spokenKey(midi)}`}
                  onPointerDown={(e) => {
                    if (e.pointerType === "mouse" && e.button !== 0) return;
                    input?.play(midi);
                    light(midi);
                    grow(midi);
                  }}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" && e.key !== " ") return;
                    e.preventDefault();
                    if (e.repeat) return;
                    input?.play(midi);
                    light(midi);
                    grow(midi);
                  }}
                >
                  <circle cx={b.x} cy={b.y} r={22} fill="transparent" />
                  <Badge hand={hand} cx={b.x} cy={b.y} n={b.n} scale={grows ? 1.2 : 1} />
                </g>
              );
            })}
            {hand === "left" && g.keyOf(midiOf("C4"))
              ? [
                  <line key="t" className="th-guide" x1={g.keyOf(midiOf("C4"))!.cx} x2={g.keyOf(midiOf("C4"))!.cx} y1={KEY_H + 4} y2={KEY_H + 12} />,
                  // C4 is the last key, so the words end at its right edge and run left under the keys.
                  word("mc", Math.min(g.keyOf(midiOf("C4"))!.cx + 18, g.bounds[1] - 2), KEY_H + 26, "Middle C", { anchor: "end" }),
                ]
              : null}
          </>
        );
      }}
    />
  );
}

// ---- fingers.moving ----------------------------------------------------------------

const MOVING_RANGE = rangeOf("C4", "E5");
const G_POSITION = ["G4", "A4", "B4", "C5", "D5"].map(midiOf);

function Moving({ alt }: { alt: string }) {
  const states = Object.fromEntries(G_POSITION.map((m) => [m, "mark" as KeyState]));
  const names = Object.fromEntries(G_POSITION.map((m) => [m, letterOf(m)]));
  const chips = Object.fromEntries(G_POSITION.map((m, i) => [m, FINGERS_UP[i]]));
  return (
    <Keys
      playable
      label={alt}
      range={MOVING_RANGE}
      bottom={56}
      states={states}
      names={names}
      chips={chips}
      overlay={(g) => {
        const m = movingModel();
        return [
          underBracket("c", m.cPosition.x1, m.cPosition.x2, m.cPosition.y, "C position", { dashed: true, bounds: g.bounds }),
          underBracket("g", m.gPosition.x1, m.gPosition.x2, m.gPosition.y, "G position", { color: "var(--hand-right)", bounds: g.bounds }),
          arcArrow("move", m.arrow.x1, m.arrow.x2, m.arrow.y, -10),
        ];
      }}
    />
  );
}

// ---- fingers.where -----------------------------------------------------------------

const noteOn = (note: string, finger: number) => ({ note, finger });

const KEYBOARD_CALLOUT: readonly Callout[] = [
  {
    text: "finger number",
    side: "bottom",
    find: (root, at) => {
      const el = root.querySelector(".pck-finger");
      if (!el) return null;
      const r = at(el);
      return { x: r.x + r.width / 2, y: r.y + r.height };
    },
  },
];

function Where({ alt }: { alt: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const narrow = useNarrow(wrap);
  return (
    <div className="th-where" ref={wrap} role="group" aria-label={alt} data-narrow={narrow || undefined}>
      <div className="th-where-panel">
        <CalloutBox alt="A keyboard with the key E lit and its finger number, 3" callouts={KEYBOARD_CALLOUT} watch={[]} className="th-barpic th-where-box">
          <div className="th-where-kb">
            <Keyboard hand="right" startNote="C4" endNote="G4" nowNotes={[noteOn("E4", 3)]} nextNotes={[]} showFingering size="md" />
          </div>
        </CalloutBox>
      </div>
      <div className="th-where-mid">same finger</div>
      <div className="th-where-panel">
        <Staff
          label="A note on the staff with its finger number, 3"
          width={160}
          padTop={1.5}
          padBottom={whereStaffModel(false).padBottom}
          build={({ narrow }) => {
            const m = whereStaffModel(narrow);
            return {
              marks: true,
              notes: [{ key: "e4", note: "E4", clef: "treble", x: m.noteX, hand: "right", finger: 3, ring: true }],
              extra: (
                <>
                  {guide("fn-l", m.leader)}
                  {word("fn", m.label.x, m.labelY, m.label.text, { bounds: [0, m.width] })}
                </>
              ),
            };
          }}
        />
      </div>
    </div>
  );
}

// ---- fingers.shape -----------------------------------------------------------------

function shape(): Drawing {
  return {
    width: SHAPE_W,
    height: SHAPE_H,
    node: (
      <>
        <rect x={10} y={110} width={300} height={26} rx={4} fill="#c9ccce" />
        <g className="th-sidehand" fill="none">
          <path d="M 20 60 L 150 48" />
          <path d="M 150 48 C 198 42, 224 74, 215 108" />
          <rect x={-38} y={-10} width={76} height={20} rx={10} transform="translate(145 91) rotate(27.5)" />
        </g>
        {shapeModel().map((w) => (
          <g key={w.label.text}>
            {guide(w.label.text, w.line)}
            {word(`w-${w.label.text}`, w.label.x, w.y, w.label.text, { anchor: "start" })}
          </g>
        ))}
      </>
    ),
  };
}

export const FINGERS_PICTURES: Record<string, Picture> = {
  "fingers.numbers.pic": (alt) => <Canvas label={alt} build={numbers} />,
  "fingers.both-hands.pic": (alt) => <Canvas label={alt} build={bothHands} />,
  "fingers.right-hand.pic": (alt) => <HandOnKeys alt={alt} hand="right" />,
  "fingers.left-hand.pic": (alt) => <HandOnKeys alt={alt} hand="left" />,
  "fingers.chords.pic": (alt) => <TwoHandsKeys alt={alt} />,
  "fingers.where.pic": (alt) => <Where alt={alt} />,
  "fingers.moving.pic": (alt) => <Moving alt={alt} />,
  "fingers.shape.pic": (alt) => <Canvas label={alt} build={shape} />,
};
