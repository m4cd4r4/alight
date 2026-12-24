// The nine pictures of Notes and rhythm (docs/theory/PAGES.md, page "Notes and
// rhythm"). All but rhythm.in-play can be heard (RhythmBeat, RhythmListen).

import type { ReactNode } from "react";
import { RhythmBeat } from "./RhythmBeat.tsx";
import { RhythmFrames } from "./RhythmFrames.tsx";
import { RhythmCountIn, RhythmCounting, RhythmDotted, RhythmLengths, RhythmLongShort, RhythmNote, RhythmSpeed } from "./RhythmListen.tsx";

type Picture = (alt: string) => ReactNode;

export const RHYTHM_PICTURES: Record<string, Picture> = {
  "rhythm.note.pic": (alt) => <RhythmNote alt={alt} />,
  "rhythm.beat.pic": (alt) => <RhythmBeat alt={alt} />,
  "rhythm.counting.pic": (alt) => <RhythmCounting alt={alt} />,
  "rhythm.long-short.pic": (alt) => <RhythmLongShort alt={alt} />,
  "rhythm.lengths.pic": (alt) => <RhythmLengths alt={alt} />,
  "rhythm.dotted.pic": (alt) => <RhythmDotted alt={alt} />,
  "rhythm.in-play.pic": (alt) => <RhythmFrames alt={alt} />,
  "rhythm.count-in.pic": (alt) => <RhythmCountIn alt={alt} />,
  "rhythm.speed.pic": (alt) => <RhythmSpeed alt={alt} />,
};
