// Which Theory sections this browser has read, and the one read last. A section
// counts as read once its text has been on screen for a while (TheorySection).
// React-free and free of the pages' content, so Home can use it without loading Theory.

const KEY = "alight:theory-read";

/** Sections in Theory. src/v2/progress.test.ts checks it against the pages. */
export const SECTION_COUNT = 44;
/** How long a section's text stays on screen before it counts as read. */
export const READ_MS = 2500;

export interface TheoryRead {
  /** Ids of the sections read, for example "keyboard.middle-c". */
  read: readonly string[];
  last: { id: string; title: string; when: number } | null;
}
export const NOTHING_READ: TheoryRead = { read: [], last: null };

const isId = (v: unknown): v is string => typeof v === "string" && /^[a-z]+\.[a-z0-9-]+$/.test(v);

/** Parse the stored JSON, keeping only well-formed parts. Never throws. */
export function parseRead(raw: string | null): TheoryRead {
  let data: unknown;
  try {
    data = JSON.parse(raw ?? "null");
  } catch {
    return NOTHING_READ;
  }
  if (typeof data !== "object" || data === null) return NOTHING_READ;
  const { read, last } = data as { read?: unknown; last?: Record<string, unknown> | null };
  return {
    read: Array.isArray(read) ? [...new Set(read.filter(isId))] : [],
    last:
      last && isId(last.id) && typeof last.title === "string" && typeof last.when === "number"
        ? { id: last.id, title: last.title, when: last.when }
        : null,
  };
}

/** `place` is null when the section was read over a lesson: the learner's place is still the lesson. */
export function withRead(state: TheoryRead, id: string, place: { title: string; when: number } | null): TheoryRead {
  return {
    read: state.read.includes(id) ? state.read : [...state.read, id],
    last: place ? { id, ...place } : state.last,
  };
}

export function readTheory(): TheoryRead {
  try {
    return parseRead(localStorage.getItem(KEY));
  } catch {
    return NOTHING_READ;
  }
}

export function markRead(id: string, place: { title: string; when: number } | null): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(withRead(readTheory(), id, place)));
  } catch {
    /* storage unavailable: nothing is remembered */
  }
}

/** The address of a section, the same as theoryPath() in content/index.ts. */
export const sectionPath = (id: string): string => `/theory/${id.replace(".", "#")}`;
