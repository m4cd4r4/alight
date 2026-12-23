// Lists every line spoken in the lessons and the file name its clip must have. Writes src/lessons/voice/manifest.csv (file, text, id, status) and
// prints what is still to record and any clip that no longer matches a line.
//
//   npm run voice:manifest

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LESSONS } from "../src/lessons/course/content.ts";
import { courseLines } from "../src/lessons/course/lines.ts";
import { clipFile, spoken } from "../src/lessons/voice-lines.ts";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../src/lessons/voice");
fs.mkdirSync(dir, { recursive: true });

const present = new Set(fs.readdirSync(dir).filter((f) => f.endsWith(".mp3")));
const lines = courseLines(LESSONS);
const files = new Set(lines.map(clipFile));

const csv = (v) => `"${String(v).replace(/"/g, '""')}"`;
const rows = lines.map((l) => {
  const file = clipFile(l);
  return [file, spoken(l), l.id, present.has(file) ? "recorded" : "to record"].map(csv).join(",");
});
const out = path.join(dir, "manifest.csv");
fs.writeFileSync(out, ["file,text,id,status", ...rows].join("\n") + "\n");

const recorded = lines.filter((l) => present.has(clipFile(l))).length;
const unused = [...present].filter((f) => !files.has(f)).sort();
console.log(`${lines.length} lines: ${recorded} recorded, ${lines.length - recorded} to record.`);
console.log(`Wrote ${path.relative(process.cwd(), out)}`);
if (unused.length) {
  console.log(`\n${unused.length} clip(s) match no current line (the line was reworded or removed):`);
  for (const f of unused) console.log(`  ${f}`);
}
