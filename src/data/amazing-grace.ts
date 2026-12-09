// Amazing Grace, the whole hymn: tune NEW BRITAIN in E. O. Excell's 1900
// harmonisation (Hymns and Sacred Songs, 1918, hymn 81; public domain), with
// all six stanzas of John Newton's text (Olney Hymns, 1779, hymn 41).
//
// Chords are read bar by bar from that score: a slash chord names the score's
// bass note. A stanza is a one-beat pick-up and 14 bars of 3/4; each line
// begins on a pick-up. Words follow the 1779-1784 prints with spelling
// modernised (saved, through, veil).

import { timelineFromBars, type BarChart } from "../music/bars.ts";

const c = (symbol: string, beat = 1) => ({ symbol, beat });

export const AMAZING_GRACE_CHART: BarChart = {
  beatsPerBar: 3,
  bpm: 80,
  pickupBeats: 1,
  pickupChord: "G",
  bars: [
    [c("G")],
    [c("G/D"), c("D7", 3)],
    [c("Em"), c("C", 3)],
    [c("G")],
    [c("G")],
    [c("G/D"), c("D7/C", 3)],
    [c("G/B"), c("G", 3)],
    [c("G")],
    [c("G/B")],
    [c("C")],
    [c("G"), c("G/B", 3)],
    [c("Em"), c("G/D", 3)],
    [c("G/D"), c("D7", 3)],
    [c("G")],
  ],
  lineStarts: [[0, 1], [4, 3], [7, 3], [11, 3]],
  stanzas: [
    ["Amazing grace! How sweet the sound", "That saved a wretch like me!", "I once was lost, but now am found,", "Was blind, but now I see."],
    ["'Twas grace that taught my heart to fear,", "And grace my fears relieved;", "How precious did that grace appear", "The hour I first believed!"],
    ["Through many dangers, toils and snares,", "I have already come;", "'Tis grace has brought me safe thus far,", "And grace will lead me home."],
    ["The Lord has promised good to me,", "His word my hope secures;", "He will my shield and portion be,", "As long as life endures."],
    ["Yes, when this flesh and heart shall fail,", "And mortal life shall cease;", "I shall possess, within the veil,", "A life of joy and peace."],
    ["The earth shall soon dissolve like snow,", "The sun forbear to shine;", "But God, who called me here below,", "Will be for ever mine."],
  ],
};

export const amazingGrace = timelineFromBars(AMAZING_GRACE_CHART);
