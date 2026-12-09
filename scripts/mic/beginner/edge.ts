// Edge cases for the beginner mic evaluation (`npm run mic:eval:beginner --
// --edge`). Same trial format, same engine and the same scoring path as the
// main matrix (matrix.ts); only the playing is unusual. One seeded RNG, so a
// seed gives the same trials. Results and definitions: docs/mic/ACCURACY.md,
// "Edge cases".
//
// Groups (section tags):
//   edge pp single / edge pp chord   very soft: the soft layer a further 6 dB down
//   edge repeat                      one chord struck 4 times, 0.4-0.8 s apart
//   edge fast                        chord changes every 200-400 ms
//   edge long silence                10-15 s of room after calibration, then a chord
//   edge noise on / edge noise off   TV noise switches on (or off) after calibration
//   edge precal 1|2|3                a chord struck while the 1 s calibration is still
//                                    listening; then the same chord again; then the next one
//   edge staccato single / chord     keys let go after 100-200 ms
//   edge wrong octave single / chord a lesson note an octave off; a chord's right hand an octave up

import { Note } from "tonal";
import { rng } from "../../../src/mic/synth.ts";
import { voiceSong } from "../../../src/music/voicing.ts";
import { ROOM_S, type OpenTrial, type StrikeSpec, type Trial } from "./engine.ts";
import { BEGINNER_CHORDS, beginnerVoicings, PROGRESSIONS, SINGLE_BLACK, SINGLE_WHITE } from "./matrix.ts";
import { CONDITIONS, BEGINNER_CONDITIONS } from "./room.ts";
import type { Layer } from "./sources.ts";

const midi = (n: string) => Note.midi(n)!;

/** Same spread as matrix.ts chordStrikes: each note 0-60 ms late, or rolled bottom-up 30-70 ms apart. */
function strikesFor(notes: number[], t0: number, layer: Layer, r: () => number, release: number | null, keyUp: number, extraDb = 0): StrikeSpec[] {
  const sorted = [...notes].sort((a, b) => a - b);
  const rolled = r() < 0.5;
  let roll = 0;
  return sorted.map((m, i) => {
    let t: number;
    if (rolled) {
      if (i > 0) roll += 0.03 + 0.04 * r();
      t = t0 + roll;
    } else t = t0 + 0.06 * r();
    return { midi: m, t, layer, gainDb: -6 + 7 * r() + extraDb, release, keyUp };
  });
}

const layerOf = (r: () => number): Layer => (["soft", "medium", "loud"] as Layer[])[Math.floor(r() * 3)];

export function buildEdgeMatrix(opts: { seed: number; quick: boolean; sources: string[] }): Trial[] {
  // A different stream from the main matrix (seed ^ constant), so adding edge
  // cases never changes the main matrix's trials.
  let r = rng(opts.seed ^ 0x3c6ef372);
  const trials: Trial[] = [];
  let id = 100000;
  const conds = opts.quick ? ["quiet", "tv"] : BEGINNER_CONDITIONS;
  const chords = opts.quick ? ["C", "G", "F", "Am"] : BEGINNER_CHORDS;
  const singles = opts.quick ? ["C4", "E4", "G4", "C3", "F#4"] : [...SINGLE_WHITE, ...SINGLE_BLACK];
  const detuneFor = (cond: string) => {
    const [lo, hi] = CONDITIONS[cond].detune;
    return lo + (hi - lo) * r();
  };
  const humFor = (cond: string) => {
    const h = CONDITIONS[cond].hum;
    return h === "either" ? (r() < 0.5 ? 50 : 60) : h;
  };
  const open = (source: string, cond: string, strikes: StrikeSpec[], segments: OpenTrial["segments"], duration: number, noiseSteps?: [number, number][]) => {
    trials.push({ kind: "open", id: id++, source, cond, seed: Math.floor(r() * 2 ** 31), detune: detuneFor(cond), humHz: humFor(cond), duration, strikes, segments, noiseSteps });
  };
  /** Every voicing the main matrix plays: RH root / 1st inversion, with or without the bass. */
  const voicings = () => {
    const out: { label: string; played: number[]; target: string[]; voicing: string; bass: boolean }[] = [];
    for (const c of chords)
      for (const v of beginnerVoicings(c)) {
        if (opts.quick && v.voicing !== "root") continue;
        for (const bass of [false, true]) out.push({ label: c, played: bass ? [v.bass, ...v.right] : [...v.right], target: v.target, voicing: v.voicing, bass });
      }
    return out;
  };

  for (const source of opts.sources) {
    for (const cond of conds) {
      // 1. Very soft (pp): soft layer, 6 dB below the main matrix's soft.
      for (const n of singles) {
        const t0 = ROOM_S + 0.2 + 0.05 * r();
        const hold = 0.5 + 2.5 * r();
        const pedal = r() < 0.5;
        const s: StrikeSpec = { midi: midi(n), t: t0, layer: "soft", gainDb: -3 * r() - 6, release: pedal ? null : t0 + hold, keyUp: t0 + hold };
        const end = t0 + hold + (pedal ? 1.5 : 0.8);
        open(source, cond, [s], [{ from: ROOM_S, to: end, target: [n], tag: { section: "edge pp single", label: n, pedal } }], end + 0.05);
      }
      for (const v of voicings()) {
        const t0 = ROOM_S + 0.2 + 0.05 * r();
        const hold = 0.5 + 2.5 * r();
        const pedal = r() < 0.5;
        const end = t0 + hold + (pedal ? 1.5 : 0.8);
        open(source, cond, strikesFor(v.played, t0, "soft", r, pedal ? null : t0 + hold, t0 + hold, -6), [{ from: ROOM_S, to: end, target: v.target, tag: { section: "edge pp chord", label: v.label, voicing: v.voicing, bass: v.bass, pedal } }], end + 0.05);
      }

      // 2. The same chord struck 4 times, 0.4-0.8 s apart (keys let go between, or pedal held).
      for (const c of chords) {
        for (const pedal of [false, true]) {
          const v = beginnerVoicings(c)[0];
          const played = [v.bass, ...v.right];
          const layer = layerOf(r);
          const strikes: StrikeSpec[] = [];
          let t = ROOM_S + 0.2 + 0.05 * r();
          for (let k = 0; k < 4; k++) {
            const gap = 0.4 + 0.4 * r();
            const up = t + gap - 0.08;
            strikes.push(...strikesFor(played, t, layer, r, pedal ? null : up, up));
            t += gap;
          }
          const end = t + 1;
          open(source, cond, strikes, [{ from: ROOM_S, to: end, target: v.target, tag: { section: "edge repeat", label: c, pedal } }], end + 0.05);
        }
      }

      // 3. Fast changes: each chord of a progression lasts 200-400 ms (two passes of the 4 chords).
      for (const prog of opts.quick ? PROGRESSIONS.slice(0, 2) : PROGRESSIONS) {
        for (const pedal of [false, true]) {
          const steps = voiceSong([...prog, ...prog], "beginner");
          const strikes: StrikeSpec[] = [];
          const segments: OpenTrial["segments"] = [];
          const layer = layerOf(r);
          let t = ROOM_S + 0.2;
          for (const st of steps) {
            const dur = 0.2 + 0.2 * r();
            const notes = [midi(st.left[0].note), ...st.right.map((n) => midi(n.note))];
            const up = t + dur - 0.02;
            // Fast hands strike together (0-30 ms spread), not rolled.
            for (const m of notes) strikes.push({ midi: m, t: t + 0.03 * r(), layer, gainDb: -6 + 7 * r(), release: pedal ? null : up, keyUp: up });
            segments.push({ from: t, to: t + dur, target: [st.left[0].note, ...st.right.map((n) => n.note)], tag: { section: "edge fast", label: prog.join("-"), pedal } });
            t += dur;
          }
          // Hold the last chord so its tail is scored like any other.
          open(source, cond, strikes, segments, t + 0.8);
        }
      }

      // 4. Long silence: 10-15 s of room after the calibration, then the first strike.
      for (const v of voicings().filter((_, i) => i % 2 === 0)) {
        const t0 = ROOM_S + 10 + 5 * r();
        const hold = 1 + 1.5 * r();
        const layer = layerOf(r);
        const end = t0 + hold + 0.8;
        open(source, cond, strikesFor(v.played, t0, layer, r, t0 + hold, t0 + hold), [{ from: ROOM_S, to: end, target: v.target, tag: { section: "edge long silence", label: v.label, voicing: v.voicing, bass: v.bass } }], end + 0.05);
      }

      // 6. A chord struck while the calibration is still listening (0.3-0.9 s
      // after the mic opens), then the same chord again, then the next chord.
      for (const c of chords) {
        const v = beginnerVoicings(c)[0];
        const next = beginnerVoicings(BEGINNER_CHORDS[(BEGINNER_CHORDS.indexOf(c) + 1) % BEGINNER_CHORDS.length])[0];
        const layer = layerOf(r);
        const t1 = 0.3 + 0.6 * r();
        const strikes = [
          ...strikesFor([v.bass, ...v.right], t1, layer, r, t1 + 1.2, t1 + 1.2),
          ...strikesFor([v.bass, ...v.right], 3.0, layer, r, 4.5, 4.5),
          ...strikesFor([next.bass, ...next.right], 5.5, layer, r, 7.0, 7.0),
        ];
        open(source, cond, strikes, [
          { from: 0, to: 2.5, target: v.target, tag: { section: "edge precal 1", label: c } },
          { from: 2.5, to: 5.0, target: v.target, tag: { section: "edge precal 2", label: c } },
          { from: 5.0, to: 7.8, target: next.target, tag: { section: "edge precal 3", label: c } },
        ], 7.85);
      }

      // 8. Wrong octave: a lesson note struck an octave above or below the lit
      // key; a chord's right hand struck an octave up (bass, if played, in place).
      for (const n of singles) {
        const t0 = ROOM_S + 0.2 + 0.05 * r();
        const hold = 0.5 + 2.5 * r();
        const pedal = r() < 0.5;
        const dir = r() < 0.5 ? 12 : -12;
        const s: StrikeSpec = { midi: midi(n) + dir, t: t0, layer: layerOf(r), gainDb: -3 * r(), release: pedal ? null : t0 + hold, keyUp: t0 + hold };
        const end = t0 + hold + (pedal ? 1.5 : 0.8);
        open(source, cond, [s], [{ from: ROOM_S, to: end, target: [n], tag: { section: "edge wrong octave single", label: n, pedal } }], end + 0.05);
      }
      for (const v of voicings()) {
        const t0 = ROOM_S + 0.2 + 0.05 * r();
        const hold = 0.5 + 2.5 * r();
        const pedal = r() < 0.5;
        const end = t0 + hold + (pedal ? 1.5 : 0.8);
        const bassMidi = midi(v.target[0]);
        const played = v.played.map((m) => (v.bass && m === bassMidi ? m : m + 12));
        open(source, cond, strikesFor(played, t0, layerOf(r), r, pedal ? null : t0 + hold, t0 + hold), [{ from: ROOM_S, to: end, target: v.target, tag: { section: "edge wrong octave chord", label: v.label, voicing: v.voicing, bass: v.bass, pedal } }], end + 0.05);
      }

      // 7. Staccato: keys let go after 100-200 ms (no pedal).
      for (const n of singles) {
        const t0 = ROOM_S + 0.2 + 0.05 * r();
        const up = t0 + 0.1 + 0.1 * r();
        const s: StrikeSpec = { midi: midi(n), t: t0, layer: layerOf(r), gainDb: -3 * r(), release: up, keyUp: up };
        open(source, cond, [s], [{ from: ROOM_S, to: t0 + 1.2, target: [n], tag: { section: "edge staccato single", label: n } }], t0 + 1.25);
      }
      for (const v of voicings()) {
        const t0 = ROOM_S + 0.2 + 0.05 * r();
        const up = t0 + 0.1 + 0.1 * r();
        open(source, cond, strikesFor(v.played, t0, layerOf(r), r, up, up), [{ from: ROOM_S, to: t0 + 1.2, target: v.target, tag: { section: "edge staccato chord", label: v.label, voicing: v.voicing, bass: v.bass } }], t0 + 1.25);
      }
    }

    // 5. Room noise that changes level mid-trial (TV/kitchen noise model; the
    // mic is 0.3 m away). "on": the calibration hears a quiet room (TV 20 dB
    // down) and the TV comes on 2.5 s in; "off": the calibration hears the TV
    // and it goes off 2.5 s in. The chord comes 3-4 s after the change.
    for (const dir of ["on", "off"] as const) {
      for (const v of voicings()) {
        for (let k = 0; k < (opts.quick ? 1 : 2); k++) {
          const tChange = 2.5;
          const t0 = tChange + 3 + r();
          const hold = 1 + 1.5 * r();
          const layer = layerOf(r);
          const end = t0 + hold + 0.8;
          const steps: [number, number][] = dir === "on" ? [[0, 0.1], [tChange, 1]] : [[0, 1], [tChange, 0.1]];
          open(source, "tv", strikesFor(v.played, t0, layer, r, t0 + hold, t0 + hold), [{ from: ROOM_S, to: end, target: v.target, tag: { section: `edge noise ${dir}`, label: v.label, voicing: v.voicing, bass: v.bass } }], end + 0.05, steps);
        }
      }
    }
  }
  // Added after the first edge run: its own random stream, so the groups above
  // keep their trials.
  r = rng(opts.seed ^ 0x1b873593);
  for (const source of opts.sources) {
    for (const cond of conds) {
      // 9. The bass key's name in the right hand, not played there (the
      // browser check's F chord): bass + RH with the RH root replaced by its
      // semitone neighbour, or left out. The RH root key must not go green
      // from the bass alone.
      for (const c of chords) {
        for (const v of beginnerVoicings(c)) {
          if (opts.quick && v.voicing !== "root") continue;
          const rootPc = v.bass % 12;
          const rhRoot = v.right.find((m) => m % 12 === rootPc)!;
          for (const kind of ["swap", "missing"] as const) {
            const t0 = ROOM_S + 0.2 + 0.05 * r();
            const hold = 0.5 + 2.5 * r();
            const pedal = r() < 0.5;
            const end = t0 + hold + (pedal ? 1.5 : 0.8);
            const rh = v.right.filter((m) => m !== rhRoot);
            if (kind === "swap") rh.push(rhRoot + (r() < 0.5 ? 1 : -1));
            open(source, cond, strikesFor([v.bass, ...rh], t0, layerOf(r), r, pedal ? null : t0 + hold, t0 + hold), [{ from: ROOM_S, to: end, target: v.target, tag: { section: `edge root ${kind}`, label: c, voicing: v.voicing, bass: true, pedal } }], end + 0.05);
          }
        }
      }

    }
  }
  return trials;
}
