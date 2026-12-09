// Routes /theory (the index) and /theory/<page>. An unknown page opens the
// index; an unknown section is handled by the reader (the top of its page).

import { useEffect } from "react";
import { matchRoute, navigate } from "../router.ts";
import { findPage } from "./content/index.ts";
import { TheoryIndex } from "./TheoryIndex.tsx";
import { TheoryReader } from "./TheoryReader.tsx";

/** True for /theory and everything under it. */
// In its own module so App can test the path without loading the Theory reader.
export { isTheoryPath } from "./path.ts";

export function TheoryRoute({ path }: { path: string }) {
  const pageId = matchRoute("/theory/:page", path)?.page;
  const page = pageId ? findPage(pageId) : undefined;
  const unknown = path !== "/theory" && path !== "/theory/" && !page;

  useEffect(() => {
    if (unknown) navigate("/theory", { replace: true });
  }, [unknown]);

  // key: each page starts from its own top, with its own pictures and held keys.
  return page ? <TheoryReader key={page.id} page={page} /> : <TheoryIndex />;
}
