// Where the learner stopped in each trial lesson, so coming back lands on the
// same bar. One localStorage entry; anything unreadable starts from the top.

const KEY = "alight:lessons-trial";

export interface Place {
  part: number;
  /** Pass within the part, and the target its bar starts on. */
  pass: number;
  at: number;
  /** The lesson was finished at least once. */
  done: boolean;
}

export const START: Place = { part: 0, pass: 0, at: 0, done: false };

const count = (v: unknown): number => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : 0);

export function parsePlaces(raw: string | null): Record<string, Place> {
  const out: Record<string, Place> = {};
  try {
    const all: unknown = JSON.parse(raw ?? "{}");
    if (typeof all !== "object" || all === null || Array.isArray(all)) return out;
    for (const [id, v] of Object.entries(all)) {
      if (typeof v !== "object" || v === null) continue;
      const p = v as Record<string, unknown>;
      out[id] = { part: count(p.part), pass: count(p.pass), at: count(p.at), done: p.done === true };
    }
  } catch {
    /* not JSON */
  }
  return out;
}

export function readPlace(id: string): Place {
  try {
    return parsePlaces(localStorage.getItem(KEY))[id] ?? START;
  } catch {
    return START;
  }
}

export function savePlace(id: string, place: Place): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...parsePlaces(localStorage.getItem(KEY)), [id]: place }));
  } catch {
    /* storage unavailable: the lesson starts from the top next time */
  }
}
