// What the course remembers in this browser: where the learner stopped in each
// lesson, so coming back lands on the same bar; the days they played; and the two
// settings. Anything unreadable falls back to the start or the default.

const PLACES = "alight:course-places";
const DAYS = "alight:course-days";
const SETTINGS = "alight:course-settings";
/** Days kept. The home counts one month. */
const MAX_DAYS = 62;

export interface Place {
  part: number;
  /** Pass within the part, and the target its bar starts on. */
  pass: number;
  at: number;
  /** The lesson was finished at least once. */
  done: boolean;
  /** Its last part was played on the beat at least once, so what it teaches can be claimed. */
  able: boolean;
  /** When it was last played, in ms. */
  when: number;
}

export const START: Place = { part: 0, pass: 0, at: 0, done: false, able: false, when: 0 };

/** `under8` and `over8` set defaults only: songs, order, words and the pass standard are the same. */
export type Age = "under8" | "over8";
/** Who reads the instructions: the learner, or recorded clips. */
export type Reading = "self" | "aloud";
export interface Settings {
  age: Age;
  reading: Reading;
}
export const DEFAULTS: Settings = { age: "over8", reading: "self" };

const count = (v: unknown): number => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : 0);

function parse(raw: string | null): unknown {
  try {
    return JSON.parse(raw ?? "null");
  } catch {
    return null;
  }
}
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function parsePlaces(raw: string | null): Record<string, Place> {
  const out: Record<string, Place> = {};
  const all = parse(raw);
  if (!isRecord(all)) return out;
  for (const [id, p] of Object.entries(all)) {
    if (isRecord(p)) out[id] = { part: count(p.part), pass: count(p.pass), at: count(p.at), done: p.done === true, able: p.able === true, when: count(p.when) };
  }
  return out;
}

export function parseSettings(raw: string | null): Settings {
  const s = parse(raw);
  if (!isRecord(s)) return DEFAULTS;
  return { age: s.age === "under8" ? "under8" : "over8", reading: s.reading === "aloud" ? "aloud" : "self" };
}

export function parseDays(raw: string | null): string[] {
  const days = parse(raw);
  return Array.isArray(days) ? days.filter((d): d is string => typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d)) : [];
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: nothing is remembered */
  }
}

export const readPlaces = (): Record<string, Place> => parsePlaces(read(PLACES));
export const readPlace = (id: string): Place => readPlaces()[id] ?? START;
export const savePlace = (id: string, place: Place): void => write(PLACES, { ...readPlaces(), [id]: place });

export const readSettings = (): Settings => parseSettings(read(SETTINGS));
export const saveSettings = (s: Settings): void => write(SETTINGS, s);

export const readDays = (): string[] => parseDays(read(DAYS));
export function markDay(day: string): void {
  const days = readDays();
  if (!days.includes(day)) write(DAYS, [...days, day].slice(-MAX_DAYS));
}
