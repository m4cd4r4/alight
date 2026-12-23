// The words "Read to me" speaks: one line for each set of instructions, with a
// stable id, so a recorded clip can be found for it (../voice-lines.ts). The
// switch stays hidden until every line of every lesson has its clip.

import type { Line } from "../voice-lines.ts";
import type { Lesson, Part } from "./types.ts";

/** The instructions showing for a part: its pass, or its warm-up. */
export function partText(part: Part, pass: number, warm: boolean): readonly string[] {
  if (part.kind === "pace") return part.passText?.[pass] ?? part.text;
  if (part.kind === "beat" && warm && part.warmUp) return part.warmUp.text;
  return part.text;
}

export function partLine(lessonId: string, part: Part, pass: number, warm: boolean): Line {
  const variant = part.kind === "pace" && part.passText && pass > 0 ? `.${pass + 1}` : part.kind === "beat" && part.warmUp && warm ? ".first" : "";
  return { id: `course.${lessonId}.${part.id}${variant}`, text: partText(part, pass, warm).join(" ") };
}

export function courseLines(lessons: readonly Lesson[]): Line[] {
  return lessons.flatMap((l) =>
    l.parts.flatMap((p) => {
      if (p.kind === "pace" && p.passText) return p.passText.map((_, i) => partLine(l.id, p, i, false));
      if (p.kind === "beat" && p.warmUp) return [partLine(l.id, p, 0, true), partLine(l.id, p, 0, false)];
      return [partLine(l.id, p, 0, false)];
    }),
  );
}
