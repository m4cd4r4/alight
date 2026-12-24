import { test } from "node:test";
import assert from "node:assert/strict";
import { LIBRARY_SOURCES } from "../../data/library-sources.ts";
import { findSection } from "../../theory/content/index.ts";
import { isBlack } from "../../hero/keys.ts";
import { movedTo } from "./address.ts";
import { findLesson, forAge, LESSONS } from "./content.ts";
import { AU_CLAIR, AU_CLAIR_CHORDS, BLACK_KEYS, BLACK_KEY_BACKING, BUNS_CHORDS, HOT_CROSS_BUNS, JINGLE_TUNE, LIGHTLY_ROW, LIGHTLY_ROW_CHORDS, LONDON_TUNE, MARY, MARY_CHORDS, MARY_FIRST, MARY_SECOND, ODE, ODE_CHORDS, ROW_TUNE, TWINKLE, TWINKLE_ROW, chordRow, leftChordRow, part, together } from "./tunes.ts";
import { COPY, HELPER, askFor, barAlone, freeCopy, goHigher, keepDown, keepHolding, lookFor, micBeat, namesOf, orPress, otherOctave, playUnlit, playedFor, pressTo, resultOf, sameKey } from "./copy.ts";
import { clipFile } from "../voice-lines.ts";
import { courseLines, partText } from "./lines.ts";
import { MAP_LESSONS, STAGES, lessonsFor } from "./map.ts";
import { daysThisMonth, dayOf, memoryPlace, nextLesson, recallLesson, sitting } from "./progress.ts";
import { DEFAULTS, START, parseDays, parsePlaces, parseSettings } from "./store.ts";
import { countInOf, judgeRun, lagOf, targetAt, toleranceAt, weakestBar, type Press } from "./timing.ts";
import type { Target } from "./types.ts";
import { keysShown } from "./keys-shown.ts";
import { voiceSong } from "../../music/voicing.ts";
import { MELODIES } from "../../data/melodies.ts";
import { minuetTheme } from "../../data/tune-figures.ts";
import { midiOf } from "../../theory/kit/keys-model.ts";
import { afterPlayed, asHeard, asLowNote, barStart, canHear, canTime, handAt, heldUnder, isLeftOnly, lenOf, isLit, missesForHelp, pictureStart, pressKey, showsLetters, walkFrom, type Walk } from "./walk.ts";

/** Every part, and the under-8 version of the ones that have it. */
const parts = LESSONS.flatMap((l) => [
  ...l.parts.map((part) => ({ id: `${l.id}/${part.id}`, part })),
  ...forAge(l, "under8").parts.filter((p) => !l.parts.includes(p)).map((part) => ({ id: `${l.id}/${part.id}, under 8`, part })),
]);
const C: Target = { start: 0, len: 4, notes: [60, 64, 67], fingers: [1, 3, 5] };
const findSource = (id: string) => LIBRARY_SOURCES.find((r) => r.id === id);
const single = (start: number, midi: number): Target => ({ start, len: 1, notes: [midi], fingers: [1] });

/* ---- Content ---- */

test("the map has 24 lessons in seven stages, and every ready lesson is in it", () => {
  assert.deepEqual(MAP_LESSONS.map((m) => m.n), Array.from({ length: 24 }, (_, i) => i + 1));
  assert.deepEqual(STAGES.map((s) => s.n), [1, 2, 3, 4, 5, 6, 7]);
  for (const l of LESSONS) {
    const { id, title, theory } = MAP_LESSONS[l.n - 1];
    assert.deepEqual({ id, title, theory }, { id: l.id, title: l.title, theory: l.theory.section });
  }
});

test("all 24 lessons are ready, six parts each, in the plan's order", () => {
  assert.deepEqual(LESSONS.map((l) => [l.n, l.id]), [
    [1, "find-any-c"],
    [2, "hot-cross-buns"],
    [3, "au-clair-de-la-lune"],
    [4, "lightly-row"],
    [5, "mary-had-a-little-lamb"],
    [6, "the-staff"],
    [7, "ode-to-joy"],
    [8, "the-c-chord"],
    [9, "london-bridge"],
    [10, "jingle-bells"],
    [11, "chord-names"],
    [12, "left-hand-tune"],
    [13, "left-hand-chords"],
    [14, "tune-over-one-note"],
    [15, "change-on-beat-1"],
    [16, "three-chords-under-a-tune"],
    [17, "broken-chords"],
    [18, "a-whole-song"],
    [19, "dotted-notes"],
    [20, "a-minor"],
    [21, "a-black-key-in-a-chord"],
    [22, "g-position"],
    [23, "count-in-three"],
    [24, "your-own-tune"],
  ]);
  for (const l of LESSONS) assert.deepEqual(l.parts.map((p) => p.id), ["hear", "find", "pace", "beat", "no-light", "use"]);
  assert.equal(findLesson("nope"), undefined);
});

test("targets fill their part in order, inside it, with a finger for every note", () => {
  for (const { id, part } of parts) {
    if (part.kind === "free") continue;
    let end = 0;
    for (const t of part.targets) {
      assert.ok(Math.abs(t.start - end) < 1e-9, `${id}: gap or overlap at beat ${t.start}`);
      assert.equal(t.notes.length, t.fingers.length, id);
      end = t.start + t.len;
    }
    assert.ok(Math.abs(end - part.beats) < 1e-9, `${id}: ends at ${end}, not ${part.beats}`);
    assert.equal(part.beats % part.barLen, 0, id);
  }
});

test("Hot Cross Buns keeps its rhythm: the penny notes are half a beat, buns is two", () => {
  assert.equal(HOT_CROSS_BUNS.length, 17);
  assert.deepEqual(HOT_CROSS_BUNS.slice(0, 3).map((t) => [t.notes[0], t.len]), [[64, 1], [62, 1], [60, 2]]);
  assert.deepEqual(HOT_CROSS_BUNS.slice(6, 14).map((t) => t.len), Array(8).fill(0.5));
});

test("the app's own notes stay clear of the learner's and inside the part", () => {
  for (const { id, part } of parts) {
    if (part.kind !== "beat" && part.kind !== "free") continue;
    for (const n of part.backing ?? []) {
      assert.ok(n.start + n.len <= part.beats + 1e-9, id);
      const own = part.targets.flatMap((t) => t.notes);
      assert.ok(!own.includes(n.midi), `${id}: ${n.midi}`);
    }
  }
  assert.ok(ROW_TUNE.every((n) => n.midi > 67));
  const last = ROW_TUNE[ROW_TUNE.length - 1];
  assert.ok(Math.abs(last.start + last.len - 16) < 1e-9);
  // A line of the song starts on every fourth beat.
  for (const b of [0, 4, 8, 12]) assert.ok(ROW_TUNE.some((n) => Math.abs(n.start - b) < 1e-9), `beat ${b}`);
});

test("words follow the Theory style: short sentences, no banned signs", () => {
  const said = LESSONS.flatMap((l) => [l.lead, l.ability, l.keysHint, ...[...l.parts, ...forAge(l, "under8").parts].flatMap((p) => [p.heading, ...p.text, ...p.targets.flatMap((t) => t.ask ?? []), ...(p.kind === "pace" ? (p.passText ?? []).flat() : []), ...(p.kind === "beat" ? (p.warmUp?.text ?? []) : [])])]);
  const home = [...MAP_LESSONS.flatMap((m) => [m.title, m.skill]), ...STAGES.map((s) => s.title), ...Object.values(HELPER), playedFor(8)];
  for (const s of [...said, ...home, ...Object.values(COPY).filter((v): v is string => typeof v === "string")]) {
    assert.ok(!/[—–…!]|\.\.\./.test(s), `banned sign: ${s}`);
    assert.ok(!/\b(easy|simple|just|obviously|wrong|mistake)\b/i.test(s), `banned word: ${s}`);
  }
  for (const s of [...said, ...home].flatMap((t) => t.split(/(?<=\.) /))) assert.ok(s.split(" ").length <= 13, `long sentence: ${s}`);
});

test("each lesson links to a real Theory section, and the section links back", () => {
  for (const l of LESSONS) {
    assert.ok(findSection(l.theory.section), l.theory.section);
    assert.ok(lessonsFor(l.theory.section).some((m) => m.id === l.id), l.id);
  }
  assert.deepEqual(lessonsFor("chords.same-notes").map((m) => m.n), [9, 13]);
  assert.deepEqual(lessonsFor("staff.lines"), []);
});

test("with no light, the line says how many notes to play and never which", () => {
  assert.equal(playUnlit(single(0, 60), true), "Play the first note.");
  assert.equal(playUnlit(single(0, 60), false), "Play the next note.");
  const unlit = parts.flatMap(({ id, part }) => (part.kind === "pace" ? part.targets.map((t) => ({ id, t })) : []));
  for (const { id, t } of unlit) {
    const line = playUnlit(t, false);
    assert.ok(!/\b[A-G]\b/.test(line), `${id}: ${line}`);
    assert.equal(line === "Play the next note.", t.notes.length === 1, `${id}: ${line}`);
  }
});

test("before a run with the beat, every line says what starts it", () => {
  for (const s of [COPY.micBacking, COPY.micLow, COPY.selfBeat, micBeat(4), micBeat(3), orPress(single(0, 60)), freeCopy("black").keys]) assert.match(s, /^Press Start/);
});

test("each tune under its chords is as long as they are", () => {
  const end = (ns: readonly { start: number; len: number }[]) => Math.max(...ns.map((n) => n.start + n.len));
  for (const [name, tune, chords, beats] of [
    ["buns", HOT_CROSS_BUNS, BUNS_CHORDS, 16],
    ["au clair", AU_CLAIR, AU_CLAIR_CHORDS, 16],
    ["lightly row", LIGHTLY_ROW, LIGHTLY_ROW_CHORDS, 32],
    ["mary", MARY, MARY_CHORDS, 32],
    ["ode", ODE, ODE_CHORDS, 16],
  ] as const) {
    assert.equal(end(tune), beats, name);
    assert.equal(end(chords), beats, name);
  }
  assert.equal(MARY_FIRST.length + MARY_SECOND.length, MARY.length);
});

test("on every first beat the tune's note is in the chord under it", () => {
  for (const [name, tune, chords] of [["au clair", AU_CLAIR, AU_CLAIR_CHORDS], ["lightly row", LIGHTLY_ROW, LIGHTLY_ROW_CHORDS], ["mary", MARY, MARY_CHORDS], ["ode", ODE, ODE_CHORDS]] as const) {
    for (const t of tune.filter((x) => x.start % 4 === 0)) {
      const under = chords.filter((n) => n.start <= t.start && n.start + n.len > t.start).map((n) => n.midi % 12);
      // F over G is the seventh of the chord, the usual harmony of Lightly Row's second bar.
      const seventh = t.notes[0] % 12 === 5 && under.includes(7);
      assert.ok(seventh || under.includes(t.notes[0] % 12), `${name}, beat ${t.start}`);
    }
  }
});

test("Ode to Joy keeps its long note: a beat and a half, then a half", () => {
  assert.deepEqual(ODE.slice(-3).map((t) => t.len), [1.5, 0.5, 2]);
});

test("under 8, the lessons for both hands (14 to 21) add a hand at a time and a held note, and keep every other step", () => {
  for (const l of LESSONS) {
    assert.equal(forAge(l, "over8"), l);
    const young = forAge(l, "under8");
    const changed = young.parts.filter((p, i) => p !== l.parts[i]);
    assert.deepEqual(changed.map((p) => p.id), l.n >= 14 && l.n <= 21 ? ["find"] : [], l.id);
    for (const p of changed) {
      const usual = l.parts.find((x) => x.id === p.id)!;
      const asks = p.targets.map((t) => t.ask);
      for (const t of usual.targets) assert.ok(asks.includes(t.ask), `${l.id}: lost "${t.ask}"`);
      assert.equal(p.targets.length, usual.targets.length + 8, l.id);
      const extra = p.targets.filter((t) => !usual.targets.some((u) => u.ask === t.ask));
      assert.ok(extra.some((t) => (t.lens?.[0] ?? t.len) > t.len || (t.lens?.at(-1) ?? t.len) > t.len), `${l.id}: nothing is held`);
      assert.deepEqual(keysShown(young), keysShown(l), `${l.id}: the keys on screen change`);
    }
  }
});

test("the plan's rules for every lesson", () => {
  for (const { id, part } of parts) {
    if (part.kind === "beat" && part.beats > 2 * part.barLen && part.targets.length > 4 && !id.startsWith("hot-cross-buns/use") && !id.startsWith("the-c-chord")) {
      assert.ok(part.warmUp, `${id}: a timed part over two bars starts with a short stretch`);
    }
    if (part.kind !== "pace") continue;
    // More than three in a row only where the tune itself has them: "buns, one a penny".
    let run = 1;
    part.targets.forEach((t, i) => {
      run = i > 0 && String(t.notes) === String(part.targets[i - 1].notes) ? run + 1 : 1;
      assert.ok(run <= (part.picture === "roll" ? 5 : 3), `${id}: one answer ${run} times running`);
    });
    if (part.passes.includes("none")) assert.ok(new Set(part.targets.map((t) => String(t.notes))).size >= 2, `${id}: no light needs a choice`);
  }
});

test("a make-your-own part keeps to one colour of keys, on both sides", () => {
  const [black, white] = LESSONS.flatMap((l) => l.parts).filter((p) => p.kind === "free");
  assert.equal(black.keys, BLACK_KEYS);
  assert.ok([...white.keys, ...white.backing.map((n) => n.midi)].every((m) => !isBlack(m)));
  assert.ok(white.backing.every((n) => n.midi < 60));
  assert.ok(BLACK_KEYS.every(isBlack));
  assert.ok(BLACK_KEY_BACKING.every((n) => isBlack(n.midi) && n.midi < 60));
});

test("the chord shapes and low notes are the ones Songs plays", () => {
  for (const name of ["F", "G"] as const) {
    const [, song] = voiceSong(["C", name], "beginner");
    const [ours] = chordRow([[name, 4]], true);
    assert.deepEqual(ours.notes, [...song.left, ...song.right].map((n) => midiOf(n.note)), name);
    assert.deepEqual(ours.fingers, [...song.left, ...song.right].map((n) => n.finger), name);
  }
});

test("the tune fits the learner's chords: on count 1 its note is in the chord", () => {
  for (const [id, tune] of [["london-bridge", LONDON_TUNE], ["jingle-bells", JINGLE_TUNE], ["chord-names", JINGLE_TUNE]] as const) {
    const part = findLesson(id)!.parts[5];
    const last = tune[tune.length - 1];
    assert.equal(last.start + last.len, part.beats, id);
    for (const t of part.targets) {
      const over = tune.find((n) => n.start === t.start)!;
      const fits = (midi: number) => t.notes.some((n) => (n - midi) % 12 === 0);
      // F over C in "is to ride" falls to E on the next beat, as the published harmony has it.
      const next = tune[tune.indexOf(over) + 1];
      const falls = next && over.midi - next.midi <= 2 && over.midi > next.midi && fits(next.midi);
      assert.ok(fits(over.midi) || falls, `${id}, beat ${t.start}`);
    }
  }
});

test("every note a lesson asks for is on screen, on a phone too", () => {
  for (const l of LESSONS) {
    const { wide, narrow } = keysShown(l);
    for (const p of l.parts) for (const t of p.targets) for (const n of t.notes) for (const r of [wide, narrow]) assert.ok(n >= r.low && n <= r.high, `${l.id}/${p.id}: ${n}`);
  }
});

test("a lesson that leads to a song names one in the library", () => {
  for (const l of LESSONS) if (l.song) assert.ok(findSource(l.song.slug), l.song.slug);
});

test("the left hand's lessons: every note is the left hand's, the fingers mirror the right", () => {
  for (const id of ["left-hand-tune", "left-hand-chords"]) for (const p of findLesson(id)!.parts) assert.ok(isLeftOnly(p.targets), `${id}/${p.id}`);
  const [tune, right] = [findLesson("left-hand-tune")!.parts[0].targets, HOT_CROSS_BUNS];
  assert.deepEqual(tune.map((t) => [t.start, t.len, t.notes[0] + 12, 6 - t.fingers[0]]), right.map((t) => [t.start, t.len, t.notes[0], t.fingers[0]]));
  assert.deepEqual(leftChordRow([["C", 4], ["F", 4], ["G", 4]]).map((t) => [t.notes, t.fingers]), [
    [[48, 52, 55], [5, 3, 1]],
    [[48, 53, 57], [5, 2, 1]],
    [[47, 50, 55], [5, 3, 1]],
  ]);
  // One finger, one key, throughout the five-finger lesson.
  const finger = new Map<number, number>();
  for (const p of findLesson("left-hand-tune")!.parts) for (const t of p.targets) assert.equal(finger.get(t.notes[0]) ?? finger.set(t.notes[0], t.fingers[0]).get(t.notes[0]), t.fingers[0], p.id);
});

test("A minor and E sit next to the chords the left hand knows, and Songs has the same notes", () => {
  const [c, am, g, e] = leftChordRow([["C", 4], ["Am", 4], ["G", 4], ["E", 4]]).map((t) => t.notes);
  assert.deepEqual([am, e], [[48, 52, 57], [47, 52, 56]]);
  // From C to A minor only the thumb moves. No finger moves more than a skip in any of the changes.
  assert.deepEqual(am.map((n, i) => n - c[i]), [0, 0, 2]);
  for (const [a, b] of [[c, am], [am, g], [g, e], [e, am]]) a.forEach((n, i) => assert.ok(Math.abs(n - b[i]) <= 2, `${a} to ${b}`));
  for (const [name, notes] of [["Am", am], ["E", e]] as const) {
    const [, song] = voiceSong(["C", name], "beginner");
    const letters = (ns: readonly number[]) => [...new Set(ns.map((n) => n % 12))].sort((a, b) => a - b);
    assert.deepEqual(letters(notes), letters(song.right.map((n) => midiOf(n.note))), name);
  }
});

test("a bar of three is counted in twice, and black keys have names once sharps are taught", () => {
  assert.deepEqual([4, 3].map(countInOf), [4, 6]);
  assert.equal(barAlone(1), "Bar 2 on its own. Press Start and count four clicks.");
  assert.equal(barAlone(1, 3), "Bar 2 on its own. Press Start and count 1, 2, 3 twice.");
  assert.equal(lookFor(56, single(0, 55), true), "That was G♯. Look for G.");
  assert.equal(otherOctave(66, single(0, 78), true), "That is F♯, one octave too low. Move up.");
  assert.equal(freeCopy("white").playing, "Play any white keys.");
});

const OVER_CHORDS = ["change-on-beat-1", "three-chords-under-a-tune", "a-whole-song", "dotted-notes", "a-minor", "a-black-key-in-a-chord"];

test("both hands: every note keeps its own length, and none is held into its next strike or past its bar", () => {
  for (const { id, part } of parts.filter((p) => p.part.names === "tune")) {
    for (const [i, t] of part.targets.entries()) {
      t.notes.forEach((midi, k) => {
        const end = t.start + lenOf(t, k);
        assert.ok(end <= (Math.floor(t.start / part.barLen) + 1) * part.barLen + 1e-9, `${id}, beat ${t.start}: ${midi} is held past its bar`);
        const again = part.targets.slice(i + 1).find((u) => u.notes.includes(midi));
        assert.ok(!again || again.start >= end - 1e-9, `${id}, beat ${t.start}: ${midi} is struck while held`);
      });
      // One hand never needs the same finger twice at once.
      const down = [...t.notes.map((_, k) => [handAt(t, k), t.fingers[k]]), ...heldUnder(part.targets, i).map((h) => [handAt(part.targets[h.target], h.note), part.targets[h.target].fingers[h.note]])];
      assert.equal(new Set(down.map(String)).size, down.length, `${id}, beat ${t.start}: a finger is needed twice`);
    }
  }
});

test("both hands: with each chord the tune's note is in it, or falls into it, or is the seventh of G or A minor", () => {
  for (const id of OVER_CHORDS) for (const part of findLesson(id)!.parts.filter((p) => p.names === "tune")) {
    part.targets.forEach((t, i) => {
      if (t.left !== 3) return;
      const [chord, note] = [t.notes.slice(0, 3), t.notes[3]];
      const fits = (midi: number) => chord.some((n) => (n - midi) % 12 === 0);
      const next = part.targets.slice(i + 1).find((u) => u.left === 0 && u.notes[0] !== note)?.notes[0] ?? note;
      assert.ok(fits(note) || (t.chord === "G" && note % 12 === 5) || (t.chord === "Am" && note % 12 === 7) || (note > next && note - next <= 2 && fits(next)), `${id}/${part.id}, beat ${t.start}`);
    });
  }
});

/** A song's melody and its chords as Songs has them: [beat, midi, length, finger] and [beat, chord]. */
function songOf(id: string) {
  const notes: number[][] = [];
  const chords: [number, string][] = [];
  let beat = 0;
  for (const word of MELODIES[id].bars.join(" ").split(" ")) {
    if (word.startsWith("@")) {
      chords.push([beat, word.slice(1)]);
      continue;
    }
    const [note, len, finger] = word.split(":");
    notes.push([beat, midiOf(note), Number(len), Number(finger)]);
    beat += Number(len);
  }
  return { notes, chords };
}

test("lesson 18 is the song Songs plays: the same notes, lengths and chords", () => {
  const { notes, chords } = songOf("twinkle-twinkle");
  assert.deepEqual(TWINKLE.map((t) => [t.start, t.notes[0], t.len]), notes.map((n) => n.slice(0, 3)));
  let at = 0;
  const ours = TWINKLE_ROW.map(([name, len]) => [(at += len) - len, name]);
  assert.deepEqual(ours, chords);
});

test("lessons 19 and 21 end on the song Songs plays: the same notes, lengths, fingers and chords", () => {
  for (const [lesson, song] of [["dotted-notes", "london-bridge"], ["a-black-key-in-a-chord", "ode-to-joy"]]) {
    const { targets } = findLesson(lesson)!.parts[5];
    const { notes, chords } = songOf(song);
    const right = targets.flatMap((t) => t.notes.flatMap((midi, i) => (handAt(t, i) === "right" ? [[t.start, midi, lenOf(t, i), t.fingers[i]]] : [])));
    assert.deepEqual(right, notes, lesson);
    // A bar that starts on the chord it is already on is struck again.
    const ours = targets.filter((t) => t.chord).map((t) => [t.start, t.chord]);
    assert.deepEqual(ours.filter(([beat]) => chords.some(([b]) => b === beat)), chords, lesson);
  }
});

test("lesson 23 is the Minuet in Songs, its eight bars of three", () => {
  const { targets, beats } = findLesson("count-in-three")!.parts[5];
  const song = minuetTheme();
  assert.deepEqual(targets.map((t) => [t.notes[0], t.len, t.fingers[0]]), song.map((n) => [midiOf(n.struck[0].note), n.beats, n.struck[0].finger]));
  assert.equal(beats, 24);
  song.forEach((n, i) => assert.equal(targets[i].start % 3 === 0, !!n.barStart, `note ${i}`));
});

test("lesson 22 moves the tune, not the fingers, and the tune fits the chords under it", () => {
  const { targets, ...use } = findLesson("g-position")!.parts[5];
  const [inC, inG] = [part(targets, 0, 32), part(targets, 32, 64)];
  assert.deepEqual(inG.map((t) => [t.start, t.len, t.notes[0] - 7, t.fingers[0]]), inC.map((t) => [t.start, t.len, t.notes[0], t.fingers[0]]));
  assert.ok(inG.every((t) => !isBlack(t.notes[0])));
  assert.ok(use.kind === "beat");
  for (const t of targets.filter((x) => x.start % 4 === 0)) {
    const under = use.backing!.filter((n) => n.start <= t.start && n.start + n.len > t.start).map((n) => n.midi % 12);
    assert.equal(under.length, 3, `beat ${t.start}`);
    assert.ok(under.includes(t.notes[0] % 12), `beat ${t.start}`);
  }
});

test("lesson 24: the notes that fit are in their chords, and the tune ends over C", () => {
  const { parts: own } = findLesson("your-own-tune")!;
  const inChord = (midi: number, name: string) => leftChordRow([[name as "C", 4]])[0].notes.some((n) => (n - midi) % 12 === 0);
  for (const t of [...own[1].targets, ...own[2].targets.filter((x) => x.start % 4 === 0)]) assert.ok(inChord(t.notes[0], t.word!), `${t.word}: ${t.notes[0]}`);
  const use = own[5];
  assert.ok(use.kind === "free" && use.chords);
  assert.equal(use.chords.at(-1)!.chord, "C");
  assert.deepEqual(use.chords.flatMap((t) => t.notes.map((midi) => ({ start: t.start, len: t.len, midi }))), use.backing);
});

test("held notes: what stays down, what is said when it does not, and what a both-hands target asks", () => {
  const row = together([single(0, 60), single(1, 62), single(2, 64), single(3, 60)], leftChordRow([["C", 4]]));
  assert.deepEqual(row.map((t) => [t.start, t.len, t.notes.length, t.left]), [[0, 1, 4, 3], [1, 1, 1, 0], [2, 1, 1, 0], [3, 1, 1, 0]]);
  assert.deepEqual(heldUnder(row, 0), []);
  assert.deepEqual(heldUnder(row, 2).map((h) => row[h.target].notes[h.note]), [48, 52, 55]);
  assert.equal(askFor(row[0]), "Left hand: the C chord. Right hand: C.");
  assert.equal(keepHolding([48, 52, 55], row[0]), "Keep holding. Add the C chord.");
  assert.equal(keepHolding([48, 60], row[0]), "Keep holding. Add low C and C.");
  assert.equal(lookFor(69, row[0]), "That was A. Look for the C chord and C.");
  assert.equal(keepDown(row[0], [48]), "Keep the C chord down while you play.");
  const [one] = together([single(0, 64)], [{ start: 0, len: 4, notes: [48], fingers: [5], left: 1 }]);
  assert.equal(askFor(one), "Left hand: low C. Right hand: E.");
  assert.equal(keepDown(one, [48]), "Keep low C down while you play.");
});

test("a low note is the left hand's, the chord over it the right's", () => {
  const [both] = chordRow([["G", 4]], true);
  assert.deepEqual(both.notes.map((_, i) => handAt(both, i)), ["left", "right", "right", "right"]);
  assert.equal(handAt(C, 0), "right");
});

/* ---- At my pace ---- */

function play(walk: Walk, targets: readonly Target[], keys: number[], held = new Set<number>()) {
  const results: string[] = [];
  for (const k of keys) {
    held.add(k);
    const r = pressKey(walk, targets, k, held);
    walk = r.walk;
    results.push(r.result);
  }
  return { walk, results };
}

test("a chord counts only when all its notes are down together", () => {
  assert.deepEqual(play(walkFrom(), [C], [60, 64, 67]).results, ["part", "part", "done"]);
  // One at a time, letting go between: never complete.
  let walk = walkFrom();
  for (const k of [60, 64, 67]) walk = pressKey(walk, [C], k, new Set([k])).walk;
  assert.deepEqual(walk, { at: 0, struck: [67], misses: 0 });
});

test("holding a chord down does not play the next one", () => {
  const held = new Set<number>();
  const first = play(walkFrom(), [C, C], [60, 64, 67], held);
  assert.equal(first.walk.at, 1);
  const again = play(first.walk, [C, C], [67], held);
  assert.deepEqual(again.results, ["part"]);
  assert.deepEqual(play(again.walk, [C, C], [60, 64], held).results, ["part", "done"]);
});

test("a miss is counted; another octave is not; a lingering key does not matter", () => {
  const t = [single(0, 60), single(1, 62)];
  assert.deepEqual(play(walkFrom(), t, [65, 72, 48, 60, 62]).results, ["miss", "octave", "octave", "hit", "done"]);
  assert.equal(pressKey(walkFrom(), t, 65, new Set([65])).walk.misses, 1);
  assert.equal(pressKey(walkFrom(2), t, 65, new Set([65])).result, "done");
});

test("any octave counts where the lesson says so, and a different one can be asked for", () => {
  const any: Target = { ...single(0, 60), anyOctave: true };
  const other: Target = { ...single(1, 72), anyOctave: true, elsewhere: true };
  assert.deepEqual(play(walkFrom(), [any, other], [62, 36, 36, 48]).results, ["miss", "hit", "same", "done"]);
  assert.deepEqual(play(walkFrom(), [any, other], [96, 60]).results, ["hit", "done"]);
  for (const { id, part } of parts) for (const t of part.targets) if (t.anyOctave) assert.equal(t.notes.length, 1, id);
  assert.equal(sameKey(60), "That is the same C. Find another one.");
  assert.equal(goHigher(62, single(0, 64)), "That was D. Go higher.");
  assert.equal(goHigher(67, single(0, 64)), "That was G. Go lower.");
});

test("a low note counts in any octave under the right hand", () => {
  const G = chordRow([["G", 4]], true);
  assert.deepEqual([31, 43, 55].map((m) => asLowNote(G, m)), [43, 43, 43]);
  // The chord's own notes, and other letters, stay what they are.
  assert.deepEqual([59, 62, 67, 48].map((m) => asLowNote(G, m)), [59, 62, 67, 48]);
  assert.equal(asLowNote([C], 48), 48);
  assert.equal(askFor(G[0]), "Play low G and the G chord together.");
  assert.equal(askFor(chordRow([["G", 4]])[0]), "Play the G chord: B, D and G.");
  assert.equal(keepHolding([43, 67], G[0]), "Keep holding. Add low G and G.");
  assert.equal(otherOctave(79, G[0]), "That is G, one octave too high. Move down.");
});

test("light fades by pass, and comes back after one miss under 8, two from 8", () => {
  const over = missesForHelp("over8");
  assert.equal(isLit("lit", single(1, 60), 4, 0, over), true);
  assert.equal(isLit("first", single(4, 60), 4, 0, over), true);
  assert.equal(isLit("first", single(5, 60), 4, 0, over), false);
  assert.equal(isLit("none", single(4, 60), 4, 0, over), false);
  assert.equal(isLit("none", single(5, 60), 4, 1, over), false);
  assert.equal(isLit("none", single(5, 60), 4, 2, over), true);
  assert.equal(isLit("none", single(5, 60), 4, 0, missesForHelp("under8")), false);
  assert.equal(isLit("none", single(5, 60), 4, 1, missesForHelp("under8")), true);
});

test("a bar starts at its first target", () => {
  assert.equal(barStart(HOT_CROSS_BUNS, 9, 4), 6);
  assert.equal(barStart(HOT_CROSS_BUNS, 0, 4), 0);
  assert.equal(barStart(HOT_CROSS_BUNS, 99, 4), 0);
});

/* ---- With the beat ---- */

const BEAT = 60000 / 72;
const perfect = (lag = 0): Press[] => HOT_CROSS_BUNS.map((t) => ({ midi: t.notes[0], time: t.start * BEAT + lag }));

test("a steady lag is taken off, so a slow cable costs nothing", () => {
  for (const lag of [0, 60, 150, -80]) {
    const j = judgeRun(HOT_CROSS_BUNS, perfect(lag), BEAT);
    assert.equal(j.on, 17, `lag ${lag}`);
    assert.ok(j.steady);
  }
  assert.equal(Math.round(lagOf(HOT_CROSS_BUNS, perfect(120), BEAT)), 120);
});

test("uneven playing is caught: every other note late by half a beat", () => {
  const presses = perfect().map((p, i) => (i % 2 ? { ...p, time: p.time + BEAT / 2 } : p));
  const j = judgeRun(HOT_CROSS_BUNS, presses, BEAT);
  assert.ok(j.on < 14, `${j.on}`);
  assert.equal(j.steady, false);
});

test("landing every note but wandering round the clicks is not steady, and says so", () => {
  // Up to 190 ms out: presses like the ones a play-through was told were steady.
  const off = [-190, 120, -60, 190, -140, 30, 160, -100, 90, -170, 50, 180, -120, 0, 150, -180, 100];
  const j = judgeRun(HOT_CROSS_BUNS, perfect().map((p, i) => ({ ...p, time: p.time + off[i] })), BEAT);
  assert.ok(j.on >= 14, `${j.on}`);
  assert.equal(j.steady, false);
  assert.match(resultOf(j, false), /early or late/);
  // A beginner's ordinary unevenness still passes.
  const small = judgeRun(HOT_CROSS_BUNS, perfect().map((p, i) => ({ ...p, time: p.time + off[i] * 0.45 })), BEAT);
  assert.equal(small.steady, true);
});

test("the bar with the most misses is offered alone; a bar of one chord is not", () => {
  const all = HOT_CROSS_BUNS.map(() => true);
  assert.equal(weakestBar(HOT_CROSS_BUNS, all, 4), null);
  assert.equal(weakestBar(HOT_CROSS_BUNS, all.map((_, i) => i !== 8 && i !== 9 && i !== 0), 4), 2);
  assert.equal(weakestBar([C], [false], 4), null);
  const gaps = judgeRun(HOT_CROSS_BUNS, perfect().filter((_, i) => i < 7 || i > 10), BEAT);
  assert.match(resultOf(gaps, false, weakestBar(HOT_CROSS_BUNS, gaps.hits, 4)), /Bar 3 slipped/);
});

test("a bar judged alone uses its own notes and the same clock", () => {
  const bar = HOT_CROSS_BUNS.filter((t) => t.start >= 8 && t.start < 12);
  const j = judgeRun(bar, perfect(40).slice(6, 14), BEAT);
  assert.equal(j.on, 8);
  assert.ok(j.steady);
});

test("a warm-up is whole bars, and shorter than its part", () => {
  for (const { id, part } of parts) {
    if (part.kind !== "beat" || !part.warmUp) continue;
    assert.equal(part.warmUp.to % part.barLen, 0, id);
    assert.ok(part.warmUp.to < part.beats, id);
  }
});

test("every note on the beat with extra ones in between is not steady, and says so", () => {
  const extra = perfect().flatMap((p, i) => (i % 2 ? [p] : [p, { midi: 72, time: p.time + 90 }]));
  const j = judgeRun(HOT_CROSS_BUNS, extra, BEAT);
  assert.equal(j.on, 17);
  assert.equal(j.steady, false);
  assert.match(resultOf(j, false), /extra notes/);
});

test("equal note lengths, the old Listen fault, are not on the beat", () => {
  const j = judgeRun(HOT_CROSS_BUNS, HOT_CROSS_BUNS.map((t, i) => ({ midi: t.notes[0], time: i * BEAT })), BEAT);
  assert.equal(j.steady, false);
});

test("hammering one key is not steady playing, and silence scores nothing", () => {
  const hammer = Array.from({ length: 80 }, (_, i) => ({ midi: 60, time: i * BEAT * 0.2 }));
  assert.equal(judgeRun(HOT_CROSS_BUNS, hammer, BEAT).steady, false);
  assert.deepEqual(judgeRun([C], [], BEAT), { hits: [false], on: 0, stray: 0, spread: 0, steady: false });
});

test("a chord is on the beat with all its notes, rolled a little", () => {
  const rolled = [{ midi: 60, time: 0 }, { midi: 64, time: 12 }, { midi: 67, time: 30 }];
  assert.equal(judgeRun([C], rolled, BEAT).on, 1);
  assert.equal(judgeRun([C], rolled.slice(0, 2), BEAT).on, 0);
});

test("tolerance narrows where notes come fast", () => {
  assert.equal(toleranceAt(HOT_CROSS_BUNS, 1), 0.3);
  assert.equal(toleranceAt(HOT_CROSS_BUNS, 7), 0.25);
});

test("the next key shows half-way through the wait for it", () => {
  assert.equal(targetAt(HOT_CROSS_BUNS, -4), 0);
  assert.equal(targetAt(HOT_CROSS_BUNS, 0.4), 0);
  assert.equal(targetAt(HOT_CROSS_BUNS, 0.5), 1);
  assert.equal(targetAt(HOT_CROSS_BUNS, 99), 16);
});

test("with no light a tune loses its letters, and the chord names stay", () => {
  for (const help of ["lit", "first"] as const) for (const names of [undefined, "hands", "letter", "tune"] as const) assert.ok(showsLetters(names, help));
  assert.deepEqual(([undefined, "hands", "letter", "tune"] as const).map((n) => showsLetters(n, "none")), [false, true, true, false]);
});

/* ---- An acoustic piano ---- */

test("the microphone judges the beat in lessons 1 to 7, 22 and 23, and never the left hand's low notes", () => {
  const timed = LESSONS.filter((l) => l.parts.some((p) => p.kind === "beat" && !p.backing && canTime(p.targets)));
  assert.deepEqual(timed.map((l) => l.n), [1, 2, 3, 4, 5, 6, 7, 22, 23]);
});

test("the microphone checks lessons 1 to 7, 12 and 22 to 24, and no lesson with chords", () => {
  assert.deepEqual(LESSONS.filter((l) => l.parts.every((p) => canHear(p.targets))).map((l) => l.n), [1, 2, 3, 4, 5, 6, 7, 12, 22, 23, 24]);
});

test("a letter from the microphone is the key asked for, else the tune's, else the nearest one", () => {
  const tune = [single(0, 60), single(1, 72), single(2, 64)];
  assert.equal(asHeard(tune, 0, 60), 60);
  assert.equal(asHeard(tune, 1, 60), 72);
  assert.equal(asHeard(tune, 0, 76), 64);
  // Not in the tune: near the note asked for, so "Go higher" and "Go lower" point the right way.
  assert.equal(asHeard([single(0, 67)], 0, 57), 69);
  assert.equal(asHeard([single(0, 60)], 0, 71), 59);
});

test("every single-note part can be played through by letter alone", () => {
  for (const { id, part } of parts.filter((p) => p.part.kind === "pace" && canHear(p.part.targets))) {
    let walk: Walk = walkFrom();
    for (const t of part.targets) {
      const m = asHeard(part.targets, walk.at, 48 + (t.notes[0] % 12));
      walk = pressKey(walk, part.targets, m, new Set([m])).walk;
    }
    assert.equal(walk.at, part.targets.length, id);
  }
});

test("I played it covers the rest of the bar, or one target with its own words", () => {
  const row = [single(0, 60), single(2, 62), single(4, 64), single(6, 65)];
  assert.equal(afterPlayed(row, 0, 4), 2);
  assert.equal(afterPlayed(row, 1, 4), 2);
  assert.equal(afterPlayed(row, 2, 4), 4);
  assert.equal(afterPlayed([{ ...row[0], ask: "Play C." }, row[1]], 0, 4), 1);
});

test("through the microphone, a run says what was heard, not what was played", () => {
  const some = judgeRun(HOT_CROSS_BUNS, perfect().slice(0, 12), BEAT);
  assert.equal(resultOf(some, false, 3, true), "Alight heard 12 of 17 notes on the beat. It missed some in bar 4.");
  assert.equal(resultOf(some, false, 3), "12 of 17 notes on the beat. Bar 4 slipped.");
});

/* ---- Words and storage ---- */

test("feedback names what was played and what to look for", () => {
  assert.equal(namesOf([60, 64, 67]), "C, E and G");
  assert.equal(askFor(single(0, 62)), "Play D.");
  assert.equal(askFor(C), "Play C, E and G together.");
  assert.equal(keepHolding([64, 67], C), "Keep holding. Add E and G.");
  assert.equal(lookFor(65, single(0, 62)), "That was F. Look for D.");
  assert.equal(lookFor(61, single(0, 62)), "That was a black key. Look for D.");
  assert.equal(otherOctave(72, single(0, 60)), "That is C, one octave too high. Move down.");
  assert.equal(otherOctave(49, single(0, 61)), "That is one octave too low. Move up.");
  assert.equal(otherOctave(36, C), "That is C, 2 octaves too low. Move up.");
  assert.match(resultOf(judgeRun([C], [], BEAT), true), /heard no chords/);
  assert.equal(resultOf(judgeRun(HOT_CROSS_BUNS, perfect(), BEAT), false), "17 of 17 notes on the beat. That is steady.");
});

test("a saved place survives; rubbish starts from the top", () => {
  assert.deepEqual(parsePlaces('{"a":{"part":2,"pass":1,"at":6,"done":true,"able":true,"when":5}}').a, { part: 2, pass: 1, at: 6, done: true, able: true, when: 5 });
  assert.deepEqual(parsePlaces('{"a":{"part":-1,"at":"x"}}').a, START);
  for (const raw of [null, "", "nope", "[]", "null", '{"a":3}']) assert.deepEqual(parsePlaces(raw), {});
});

test("settings and days fall back when unreadable", () => {
  assert.deepEqual(parseSettings('{"age":"under8","reading":"aloud"}'), { age: "under8", reading: "aloud" });
  for (const raw of [null, "nope", "[]", '{"age":7}']) assert.deepEqual(parseSettings(raw), DEFAULTS);
  assert.deepEqual(parseDays('["2026-12-01",3,"x"]'), ["2026-12-01"]);
  for (const raw of [null, "{}", "nope"]) assert.deepEqual(parseDays(raw), []);
});

/* ---- The course home ---- */

const lessonAt = (n: number) => ({ ...LESSONS[0], id: `l${n}`, n });
const FOUR = [1, 2, 3, 4].map(lessonAt);
const done = (when: number) => ({ ...START, done: true, when });

test("the next lesson: one left part-way, then the one after the last finished, then any not done", () => {
  assert.equal(nextLesson(FOUR, {})?.n, 1);
  assert.equal(nextLesson(FOUR, { l1: done(1), l3: { ...START, part: 2, when: 2 } })?.n, 3);
  assert.equal(nextLesson(FOUR, { l2: { ...START, part: 1, when: 5 }, l3: { ...START, at: 4, when: 2 } })?.n, 2);
  // Starting at lesson 3 does not send the learner back to 1.
  assert.equal(nextLesson(FOUR, { l3: done(1) })?.n, 4);
  assert.equal(nextLesson(FOUR, { l1: done(9), l4: done(3) })?.n, 2);
  assert.equal(nextLesson(FOUR, { l3: done(1), l4: done(2) })?.n, 1);
  assert.equal(nextLesson(FOUR, { l1: done(1), l2: done(1), l3: done(1), l4: done(1) }), null);
  // Playing a finished lesson again does not make it the next one.
  assert.equal(nextLesson(FOUR, { l1: { ...done(9), part: 3 } })?.n, 2);
});

test("last time's tune is offered from the next day, at its hardest pass with no light", () => {
  const now = new Date(2026, 11, 23, 9).getTime();
  const lastNight = new Date(2026, 11, 22, 23, 50).getTime();
  assert.equal(recallLesson(FOUR, { l1: done(lastNight - 1), l2: done(lastNight) }, now)?.n, 2);
  assert.equal(recallLesson(FOUR, { l1: done(now - 60000) }, now), null);
  assert.equal(recallLesson(FOUR, {}, now), null);
  assert.deepEqual(LESSONS.map((l) => memoryPlace(l)).map((m) => [m.part, m.pass]), [[4, 0], [4, 1], [4, 1], [4, 1], [4, 0], [4, 0], [4, 0], [4, 0], [4, 0], [4, 0], [4, 0], [4, 1], [4, 0], [4, 1], [4, 1], [4, 1], [4, 1], [4, 1], [4, 1], [4, 1], [4, 1], [4, 1], [4, 2], [4, 1]]);
});

test("days played counts this month only, each day once", () => {
  const now = new Date(2026, 11, 23).getTime();
  assert.equal(dayOf(now), "2026-12-23");
  assert.equal(daysThisMonth(["2026-11-30", "2026-12-01", "2026-12-01", "2026-12-23"], now), 2);
});

test("a sitting runs on until a half-hour gap", () => {
  const min = 60000;
  const first = sitting(null, 0);
  assert.deepEqual(sitting(first, 10 * min), { from: 0, last: 10 * min });
  assert.deepEqual(sitting(first, 40 * min), { from: 40 * min, last: 40 * min });
});

test("every set of instructions has one line to record, with its own id and file", () => {
  const lines = courseLines(LESSONS);
  assert.equal(new Set(lines.map((l) => l.id)).size, lines.length);
  assert.equal(new Set(lines.map(clipFile)).size, lines.length);
  assert.ok(lines.length >= 6 * LESSONS.length);
  const beat = LESSONS[1].parts[3];
  assert.notDeepEqual(partText(beat, 0, true), partText(beat, 0, false));
});

test("every part has a line for the person helping", () => {
  for (const { id, part } of parts) assert.ok(HELPER[part.id], id);
  assert.equal(pressTo(64, "go on"), "Press E to go on.");
});

test("where the letter is the chord, the next bar is always in the picture", () => {
  // A laptop and an upright phone show two rows; a phone on its side one row, from the bar being played.
  const sizes = [
    { rowBeats: 8, shown: 2, byBar: false },
    { rowBeats: 4, shown: 2, byBar: false },
    { rowBeats: 8, shown: 1, byBar: true },
  ];
  for (const { id, part } of parts.filter((p) => p.part.names === "letter")) {
    const { barLen, beats } = part;
    for (const size of sizes) {
      for (let bar = 0; bar < beats / barLen; bar++) {
        const start = pictureStart(bar, { barLen, beats, ...size });
        const last = Math.min(beats, (bar + 2) * barLen);
        assert.ok(start <= bar * barLen && last <= start + size.shown * size.rowBeats, `${id} bar ${bar + 1}`);
      }
    }
  }
});

test("old and unknown lesson addresses go to the course", () => {
  const known = (id: string) => findLesson(id) !== undefined;
  assert.equal(movedTo("/lessons", known), null);
  assert.equal(movedTo("/lessons/", known), null);
  assert.equal(movedTo("/lessons/hot-cross-buns", known), null);
  assert.equal(movedTo("/lessons/new", known), "/lessons");
  assert.equal(movedTo("/lessons/new/", known), "/lessons");
  assert.equal(movedTo("/lessons/new/the-c-chord", known), "/lessons/the-c-chord");
  assert.equal(movedTo("/lessons/trial/hot-cross-buns", known), "/lessons/hot-cross-buns");
  // Units of the lessons this course replaced.
  for (const id of ["meet-your-hands", "three-magic-notes", "playing-together"]) assert.equal(movedTo(`/lessons/${id}`, known), "/lessons");
  assert.equal(movedTo("/lessons/new/nope", known), "/lessons");
  assert.equal(movedTo("/lessons/a/b", known), "/lessons");
});
