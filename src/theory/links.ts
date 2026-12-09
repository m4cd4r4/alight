// Where the book icon goes. In Play it opens the Theory index; in a lesson it
// opens the section named here (docs/theory/PAGES.md, "Links from the app").
// `undefined` opens the index (The Big Song, intro ruling 23).

import { theoryPath } from "./content/index.ts";

/** Lesson id -> the section id its book icon opens, or undefined for /theory. */
export const LESSON_THEORY: Readonly<Record<string, string | undefined>> = {
  "meet-your-hands": "fingers.numbers",
  "three-magic-notes": "keyboard.names",
  "the-whole-hand": "fingers.right-hand",
  "reading-the-map": "staff.lines",
  "left-hand-wakes-up": "fingers.left-hand",
  "g-is-for-go": "fingers.moving",
  "playing-together": undefined,
};

/** The path the book icon opens from a lesson. An unknown lesson opens the index. */
export function lessonTheoryPath(lessonId: string): string {
  return theoryPath(LESSON_THEORY[lessonId]);
}
