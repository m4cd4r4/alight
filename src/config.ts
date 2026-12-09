// Build-time flags. Vite inlines `import.meta.env.VITE_*` as literals, so a
// public build (VITE_PUBLIC_ONLY=1) tree-shakes the full-app features out.

/**
 * Public-only build, for the hosted site: the bundled song library, the
 * client-side chord-sheet paste, Play and Lessons. Everything that needs the
 * local helper, the chord service or a Google API (title search, YouTube search
 * and import, audio upload, shared YouTube links, "Not this version?") is dropped
 * and no password screen is shown. Default (unset) = the full app, which a
 * player runs locally. The per-feature switches live in features.ts.
 *
 * Optional chaining: node-run unit tests import this file where import.meta.env
 * does not exist (see gate.ts).
 */
export const PUBLIC_ONLY = import.meta.env?.VITE_PUBLIC_ONLY === "1";
