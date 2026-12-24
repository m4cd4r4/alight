// All five Theory pages, in reading order, and the lookups the reader uses.

import type { PageId, TheoryPage, TheorySection } from "../types.ts";
import { CHORDS } from "./chords.ts";
import { FINGERS } from "./fingers.ts";
import { KEYBOARD } from "./keyboard.ts";
import { RHYTHM } from "./rhythm.ts";
import { STAFF } from "./staff.ts";

/** Reading order: keys, the staff, rhythm, chords, then fingers. */
export const PAGES: readonly TheoryPage[] = [KEYBOARD, STAFF, RHYTHM, CHORDS, FINGERS];

export const INDEX_HEADING = "Theory";
export const MORE_LABEL = "More";
export const TRY_LABEL = "Try it";
export const BACK_LABEL = "All pages";
/** The last page leads on to the lessons. */
export const LAST_LABEL = "Go to Lessons";
export const nextLabel = (title: string) => `Next: ${title}`;

export function findPage(id: string): TheoryPage | undefined {
  return PAGES.find((p) => p.id === id);
}

/** The slug of a section id: "keyboard.middle-c" -> "middle-c". */
export function slugOf(sectionId: string): string {
  return sectionId.slice(sectionId.indexOf(".") + 1);
}

export function findSection(sectionId: string): TheorySection | undefined {
  for (const p of PAGES) {
    const s = p.sections.find((x) => x.id === sectionId);
    if (s) return s;
  }
  return undefined;
}

/** The page after this one, or undefined on the last page. */
export function nextPage(id: PageId): TheoryPage | undefined {
  const i = PAGES.findIndex((p) => p.id === id);
  return i >= 0 ? PAGES[i + 1] : undefined;
}

/** The path for a section id, or for a page id, or "/theory". */
export function theoryPath(target?: string): string {
  if (!target) return "/theory";
  const dot = target.indexOf(".");
  if (dot < 0) return `/theory/${target}`;
  return `/theory/${target.slice(0, dot)}#${target.slice(dot + 1)}`;
}
