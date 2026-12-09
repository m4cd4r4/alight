/** True for the Theory door's routes: /theory and /theory/<page>. */
export function isTheoryPath(path: string): boolean {
  return path === "/theory" || path.startsWith("/theory/");
}
