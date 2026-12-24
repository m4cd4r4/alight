// What Home says about progress: where Resume goes (the lesson, Theory section or
// song used last) and how full the ring on each door is. Pure: it is given what the
// browser has stored, so it can be tested.

import { pathOf } from "../lessons/course/address.ts";
import { MAP_LESSONS } from "../lessons/course/map.ts";
import { isStarted, nextLesson } from "../lessons/course/progress.ts";
import type { Place } from "../lessons/course/store.ts";
import { SECTION_COUNT, sectionPath, type TheoryRead } from "../theory/read.ts";
import { HOME_COPY } from "./home-copy.ts";
import type { LastPlayed } from "./recent.ts";

type Places = Readonly<Record<string, Place | undefined>>;

/** Parts in every lesson. progress.test.ts checks it against the course. */
export const PARTS = 6;

export interface Stored {
  places: Places;
  theory: TheoryRead;
  /** The song played last, or null when there is none or it can no longer be opened. */
  song: LastPlayed | null;
}

export type ResumeTarget = { kind: "page"; to: string; label: string } | { kind: "song"; label: string };

/** The lesson to go back to: the one played last, or the one after it once it is finished. */
function lessonTarget(places: Places): { target: ResumeTarget; when: number } | null {
  const when = (id: string) => places[id]?.when ?? 0;
  const last = MAP_LESSONS.reduce((a, b) => (when(b.id) > when(a.id) ? b : a));
  const place = places[last.id];
  if (!place || place.when === 0) return null;
  const midway = place.part > 0 || place.pass > 0 || place.at > 0;
  const lesson = place.done && !midway ? nextLesson(MAP_LESSONS, places) : last;
  if (!lesson) return null;
  return { target: { kind: "page", to: pathOf(lesson.id), label: HOME_COPY.lessonAt(lesson.n, lesson.title) }, when: place.when };
}

/** The latest of the three, or null on a browser that has done nothing yet. */
export function resumeTarget({ places, theory, song }: Stored): ResumeTarget | null {
  const all: { target: ResumeTarget; when: number }[] = [];
  const lesson = lessonTarget(places);
  if (lesson) all.push(lesson);
  if (theory.last) {
    all.push({ target: { kind: "page", to: sectionPath(theory.last.id), label: HOME_COPY.theoryAt(theory.last.title) }, when: theory.last.when });
  }
  // A song stored before times were kept counts as the oldest.
  if (song) all.push({ target: { kind: "song", label: song.title }, when: song.when ?? 0 });
  return all.sort((a, b) => b.when - a.when)[0]?.target ?? null;
}

export interface DoorProgress {
  /** How full the ring is, 0 to 1. Null: no ring. */
  share: number | null;
  /** The words under the door's name. */
  text: string;
}

const lessonsProgress = (places: Places): DoorProgress | null => {
  const done = MAP_LESSONS.filter((l) => places[l.id]?.done).length;
  const going = MAP_LESSONS.filter((l) => isStarted(places[l.id]));
  if (done === 0 && going.length === 0) return null;
  // A lesson part-way counts for the parts behind it.
  const parts = going.reduce((sum, l) => sum + Math.min(places[l.id]?.part ?? 0, PARTS - 1) / PARTS, 0);
  return { share: (done + parts) / MAP_LESSONS.length, text: HOME_COPY.lessonsDone(done, MAP_LESSONS.length) };
};

const theoryProgress = ({ read }: TheoryRead): DoorProgress | null => {
  const n = Math.min(read.length, SECTION_COUNT);
  return n === 0 ? null : { share: n / SECTION_COUNT, text: HOME_COPY.sectionsRead(n, SECTION_COUNT) };
};

/** Songs has no end to reach, so its ring is the song played last. */
const songProgress = (song: LastPlayed | null): DoorProgress | null =>
  song && {
    share: song.position && song.total ? Math.min(1, (song.position + 1) / song.total) : null,
    text: song.title,
  };

/** By door address. A door with nothing to show is left out; Free play never has any. */
export function doorProgress(stored: Stored): Readonly<Record<string, DoorProgress | null>> {
  return {
    "/lessons": lessonsProgress(stored.places),
    "/theory": theoryProgress(stored.theory),
    "/songs": songProgress(stored.song),
  };
}
