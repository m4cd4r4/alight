// The recorded clips in ./voice, found at build time. A line has a clip only
// when a file named clipFile(line) is there; everything else stays text-only.

import { clipFile, type Line } from "./voice-lines.ts";

const files = import.meta.glob<string>("./voice/*.mp3", { eager: true, query: "?url", import: "default" });
const byName = new Map(Object.entries(files).map(([path, url]) => [path.slice("./voice/".length), url]));

export const clipUrl = (line: Line): string | null => byName.get(clipFile(line)) ?? null;
