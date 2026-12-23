// Where the course lives, and where addresses from before it moved here go.

import { matchRoute } from "../../router.ts";

export const HOME = "/lessons";
export const pathOf = (id: string): string => `${HOME}/${id}`;

/** The lesson an address names, or undefined for the course home. */
export const lessonIdIn = (path: string): string | undefined => matchRoute(`${HOME}/:id`, path)?.id;

/**
 * Where an address should go instead, or null when it is right as it is. The
 * course was built at /lessons/new (and /lessons/trial before that); an id nobody
 * knows, such as a unit of the lessons this course replaced, goes to the home.
 */
export function movedTo(path: string, known: (id: string) => boolean): string | null {
  const old = /^\/lessons\/(?:new|trial)(?:\/([^/]*))?\/?$/.exec(path);
  if (old) return old[1] && known(old[1]) ? pathOf(old[1]) : HOME;
  if (path === HOME || path === `${HOME}/`) return null;
  const id = lessonIdIn(path);
  return id && known(id) ? null : HOME;
}
