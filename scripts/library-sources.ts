// Rewrites docs/library/SOURCES.md from src/data/library-sources.ts.
// Run: npm run library:sources
import { mkdirSync, writeFileSync } from "node:fs";
import { renderSourcesMarkdown } from "../src/data/library-sources-md.ts";

const out = new URL("../docs/library/SOURCES.md", import.meta.url);
mkdirSync(new URL("../docs/library/", import.meta.url), { recursive: true });
writeFileSync(out, renderSourcesMarkdown());
console.log("wrote docs/library/SOURCES.md");
