// Every drawn picture, by picture id. All 43 sections have one; a section whose
// id is not here would show a labelled placeholder card, so the reader renders
// any page from content data.

import type { ReactNode } from "react";
import { CHORDS_PICTURES } from "./chords-pictures.tsx";
import { FINGERS_PICTURES } from "./fingers-pictures.tsx";
import { KEYBOARD_PICTURES } from "./keyboard-pictures.tsx";
import { RHYTHM_PICTURES } from "./rhythm-pictures.tsx";
import { STAFF_PICTURES } from "./staff-pictures.tsx";

export type Picture = (alt: string) => ReactNode;

export const PICTURES: Readonly<Record<string, Picture>> = {
  ...KEYBOARD_PICTURES,
  ...STAFF_PICTURES,
  ...RHYTHM_PICTURES,
  ...CHORDS_PICTURES,
  ...FINGERS_PICTURES,
};
