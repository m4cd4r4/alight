// The instrument registry as DATA - no smplr import here, so this file pulls
// nothing into the bundle. The engine reads these rows to know what to lazily
// construct.
//
// `grand` is the SplendidGrandPiano (individual samples, vendored eagerly to
// /samples). The rest are General MIDI soundfonts (one self-hosted gleitz .js
// file each, under /samples/sf, vendored by scripts/fetch-piano-samples.mjs) -
// zero runtime CDN. Each is fetched only when the user picks it (lazy), so the
// default grand keeps first paint byte-identical.

export type InstrumentId =
  | "grand"
  | "epiano"
  | "guitar-nylon"
  | "guitar-steel"
  | "strings"
  | "organ"
  | "marimba";

/** Which smplr loader builds an instrument, and with what data. */
export type SmplrKind =
  | { kind: "splendid"; baseUrl: string; formats: string[] }
  | { kind: "soundfont"; url: string };

export interface InstrumentDef {
  id: InstrumentId;
  label: string;
  smplr: SmplrKind;
  /** Reverb send level, 0..1 - drier for percussive tones, wetter for pads. */
  reverbWet: number;
}

// Self-hosted gleitz soundfont path (MusyngKite, mp3 for broad browser support).
const sf = (name: string): SmplrKind => ({ kind: "soundfont", url: `/samples/sf/${name}-mp3.js` });

export const INSTRUMENTS: Record<InstrumentId, InstrumentDef> = {
  grand: {
    id: "grand",
    label: "Grand",
    // Self-hosted samples (vendored by scripts/fetch-piano-samples.mjs); no
    // runtime dependency on smplr's CDN. Both ogg and m4a are vendored: Safari /
    // iOS cannot decode Ogg Vorbis, so engine.ts serves the m4a there (the
    // grand was silent on every Safari while it shipped ogg-only).
    smplr: { kind: "splendid", baseUrl: "/samples", formats: ["ogg", "m4a"] },
    reverbWet: 0.08,
  },
  epiano: { id: "epiano", label: "E-Piano", smplr: sf("electric_piano_1"), reverbWet: 0.12 },
  "guitar-nylon": { id: "guitar-nylon", label: "Nylon guitar", smplr: sf("acoustic_guitar_nylon"), reverbWet: 0.12 },
  "guitar-steel": { id: "guitar-steel", label: "Steel guitar", smplr: sf("acoustic_guitar_steel"), reverbWet: 0.12 },
  strings: { id: "strings", label: "Strings", smplr: sf("string_ensemble_1"), reverbWet: 0.2 },
  organ: { id: "organ", label: "Organ", smplr: sf("drawbar_organ"), reverbWet: 0.16 },
  marimba: { id: "marimba", label: "Marimba", smplr: sf("marimba"), reverbWet: 0.1 },
};

// The velocities the engine strikes with: a chord change lands on the strong
// beat, a single melody / figure note, a key the user taps.
export const STRIKE_VELOCITY = { chord: 96, melody: 92, note: 95 } as const;

// The grand is recorded in velocity layers (soft to loud). The app only ever
// strikes at STRIKE_VELOCITY, which falls in one layer, so only the layers that
// range touches are fetched and decoded: every note, none of the unused layers.
// Add a velocity outside this range and it plays silently, so derive the range
// from STRIKE_VELOCITY rather than writing numbers here.
const strikes = Object.values(STRIKE_VELOCITY);
export const GRAND_NOTES_TO_LOAD = {
  notes: Array.from({ length: 128 }, (_, midi) => midi),
  velocityRange: [Math.min(...strikes), Math.max(...strikes)] as [number, number],
};

export const DEFAULT_INSTRUMENT: InstrumentId = "grand";
export const INSTRUMENT_LIST: InstrumentDef[] = Object.values(INSTRUMENTS);
