// The nine pictures of The keyboard, each a Keys picture with its marks, all
// playable (docs/theory/PAGES.md, page "The keyboard"). Overlay coordinates
// have y = 0 at the top of the keys. Registered by id in pictures/index.ts.

import type { ReactNode } from "react";
import { Keys, type KeysGeometry } from "../kit/Keys.tsx";
import { blackGroups, edgesOf, flatOf, letterOf, midiOf, midisIn, rangeOf, KEY_H, type KeyState } from "../kit/keys-model.ts";
import { arcArrow, bracket, handLegend, lineArrow, tick, word } from "../kit/marks.tsx";

const C3_C5 = rangeOf("C3", "C5");
const C4_C5 = rangeOf("C4", "C5");
const MID_C = midiOf("C4");

type Picture = (alt: string) => ReactNode;

/** A map from each given key to one value. */
function each<T>(midis: readonly number[], value: (m: number) => T): Record<number, T> {
  return Object.fromEntries(midis.map((m) => [m, value(m)]));
}

const whites = (range = C3_C5) => midisIn(range, true);
const keyAt = (g: KeysGeometry, midi: number) => g.keyOf(midi);

export const KEYBOARD_PICTURES: Record<string, Picture> = {
  "keyboard.keys.pic": (alt) => <Keys playable label={alt} range={C3_C5} narrowRange={C4_C5} />,

  "keyboard.high-low.pic": (alt) => (
    <Keys
      playable
      label={alt}
      range={C3_C5}
      narrowRange={C4_C5}
      bottom={44}
      overlay={(g) => [
        lineArrow("arrow", 20, g.width - 20, KEY_H + 22),
        word("low", 20, KEY_H + 42, "low", { bounds: g.bounds }),
        word("high", g.width - 20, KEY_H + 42, "high", { bounds: g.bounds }),
      ]}
    />
  ),

  "keyboard.black-keys.pic": (alt) => (
    <Keys
      playable
      label={alt}
      range={C3_C5}
      narrowRange={C4_C5}
      top={40}
      overlay={(g) =>
        blackGroups(g.range).map((grp) => {
          const first = keyAt(g, grp[0]);
          const last = keyAt(g, grp[grp.length - 1]);
          if (!first || !last) return null;
          return bracket(`g${grp[0]}`, edgesOf(first)[0], edgesOf(last)[1], -10, String(grp.length));
        })
      }
    />
  ),

  "keyboard.middle-c.pic": (alt) => {
    const cSharp4 = midiOf("C#4");
    const dSharp4 = midiOf("D#4");
    return (
      <Keys
        playable
        namesOnPress
        label={alt}
        range={C3_C5}
        narrowRange={C4_C5}
        top={40}
        bottom={36}
        states={{ [MID_C]: "mark" }}
        names={each(whites().filter((m) => m % 12 === 0), () => "C")}
        overlay={(g) => {
          const a = keyAt(g, cSharp4);
          const b = keyAt(g, dSharp4);
          const c = keyAt(g, MID_C);
          return [
            a && b ? bracket("two", edgesOf(a)[0], edgesOf(b)[1], -10, "2") : null,
            c ? tick("tick", c.cx, KEY_H + 4, KEY_H + 12) : null,
            c ? word("mc", c.cx, KEY_H + 26, "Middle C", { bounds: g.bounds }) : null,
          ];
        }}
      />
    );
  },

  "keyboard.names.pic": (alt) => {
    const c4c5 = whites(C4_C5);
    return (
      <Keys
        playable
        namesOnPress
        label={alt}
        range={C4_C5}
        states={{ [MID_C]: "mark" }}
        names={each(c4c5, letterOf)}
      />
    );
  },

  "keyboard.octave.pic": (alt) => {
    const cTrio = [midiOf("C3"), MID_C, midiOf("C5")];
    return (
      <Keys
        playable
        namesOnPress
        label={alt}
        range={C3_C5}
        top={48}
        states={each(cTrio, (): KeyState => "mark")}
        names={each(cTrio, () => "C")}
        overlay={(g) =>
          [0, 1].map((i) => {
            const a = keyAt(g, cTrio[i]);
            const b = keyAt(g, cTrio[i + 1]);
            if (!a || !b) return null;
            return (
              <g key={`oct${i}`}>
                {arcArrow(`arc${i}`, a.cx, b.cx, -4, 28, false)}
                {word(`w${i}`, (a.cx + b.cx) / 2, -38, "octave", { bounds: g.bounds })}
              </g>
            );
          })
        }
      />
    );
  },

  "keyboard.steps-skips.pic": (alt) => {
    const c = midiOf("C4");
    const d = midiOf("D4");
    const e = midiOf("E4");
    const gg = midiOf("G4");
    const named = whites(C4_C5).filter((m) => m <= gg);
    return (
      <Keys
        playable
        label={alt}
        range={C4_C5}
        top={36}
        bottom={44}
        names={each(named, letterOf)}
        overlay={(g) => {
          const x = (m: number) => keyAt(g, m)?.cx ?? 0;
          return [
            arcArrow("step1", x(c), x(d), -4, 14),
            arcArrow("step2", x(d), x(e), -4, 14),
            word("step", (x(c) + x(d)) / 2, -22, "step", { bounds: g.bounds }),
            arcArrow("skip1", x(c), x(e), KEY_H + 4, -18),
            arcArrow("skip2", x(e), x(gg), KEY_H + 4, -18),
            word("skip", (x(c) + x(e)) / 2, KEY_H + 38, "skip", { bounds: g.bounds }),
          ];
        }}
      />
    );
  },

  "keyboard.sharps-flats.pic": (alt) => {
    const blacks = midisIn(C4_C5).filter((m) => !whites(C4_C5).includes(m));
    const cSharp = midiOf("C#4");
    return (
      <Keys
        playable
        label={alt}
        range={C4_C5}
        top={30}
        nameColor="#555"
        names={each(whites(C4_C5), letterOf)}
        pairs={each(blacks, (m) => [letterOf(m), flatOf(m)] as const)}
        outline={[cSharp]}
        overlay={(g) => {
          const black = keyAt(g, cSharp)?.cx ?? 40;
          const left = keyAt(g, MID_C)?.cx ?? 20;
          const right = keyAt(g, midiOf("D4"))?.cx ?? 60;
          return [lineArrow("from-c", left, black - 3, -14), lineArrow("from-d", right, black + 3, -14)];
        }}
      />
    );
  },

  "keyboard.two-hands.pic": (alt) => (
    <Keys
      playable
      namesOnPress
      label={alt}
      range={C3_C5}
      bottom={48}
      states={each(midisIn(C3_C5), (): KeyState => "soft")}
      overlay={(g) => {
        const split = (keyAt(g, MID_C)?.cx ?? 300) - 20;
        return [
          handLegend("left", split / 2, KEY_H + 32, "left", "Left hand"),
          handLegend("right", (split + g.width) / 2, KEY_H + 32, "right", "Right hand"),
        ];
      }}
    />
  ),
};
