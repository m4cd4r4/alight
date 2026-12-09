// Run with: npm test. Keeps every song's form, its later verses and the
// expanded library in step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PD_LIBRARY } from "./pd-library.ts";
import { PD_LYRICS } from "./pd-lyrics.ts";
import { PD_VERSES } from "./pd-verses.ts";
import { SONG_FORMS } from "./song-forms.ts";

const IDS = new Set(["amazing-grace", ...PD_LIBRARY.map((e) => e.id)]);

test("every form and every verse list belongs to a library song", () => {
  for (const id of Object.keys(SONG_FORMS)) assert.ok(IDS.has(id), `SONG_FORMS key ${id} is not a library song`);
  for (const id of Object.keys(PD_VERSES)) assert.ok(SONG_FORMS[id], `PD_VERSES key ${id} has no form`);
});

test("forms are well formed", () => {
  for (const [id, f] of Object.entries(SONG_FORMS)) {
    assert.ok(f.beatsPerBar === 3 || f.beatsPerBar === 4, `${id}: beatsPerBar ${f.beatsPerBar}`);
    assert.ok(Number.isInteger(f.passes) && f.passes >= 1, `${id}: passes ${f.passes}`);
    if (f.passesPerVerse) assert.equal(f.passes % f.passesPerVerse, 0, `${id}: passes not a whole number of verses`);
    if (f.sections) assert.equal(f.sections.length, f.passes / (f.passesPerVerse ?? 1), `${id}: one section name per part`);
    if (f.passes > 1) assert.match(f.versesUrl ?? "", /^https:\/\//, `${id}: a repeated song needs its verse source`);
    if (f.versesUrl) {
      const open = f.versesUrl.split("(").length, close = f.versesUrl.split(")").length;
      assert.equal(open, close, `${id}: unbalanced brackets in versesUrl ${f.versesUrl}`);
    }
  }
});

test("a lyric song has words for every pass, each split into verse 1's lines", () => {
  for (const [id, verses] of Object.entries(PD_VERSES)) {
    const verse1 = PD_LYRICS[id];
    assert.ok(verse1, `${id}: later verses but no verse 1`);
    assert.equal(verses.length, SONG_FORMS[id].passes - 1, `${id}: words for ${verses.length + 1} of ${SONG_FORMS[id].passes} passes`);
    verses.forEach((v, i) => {
      assert.equal(v.length, verse1.length, `${id}: pass ${i + 2} has ${v.length} lines, verse 1 has ${verse1.length}`);
      for (const line of v) assert.ok(line.trim().length > 0, `${id}: empty line in pass ${i + 2}`);
    });
  }
  for (const [id, f] of Object.entries(SONG_FORMS)) {
    if (PD_LYRICS[id] && f.passes > 1) assert.ok(PD_VERSES[id], `${id}: lyric song repeats ${f.passes} times with no later verses`);
  }
});

test("the expanded library plays every pass: length = one pass x passes", () => {
  for (const entry of PD_LIBRARY) {
    const f = SONG_FORMS[entry.id];
    if (!f || entry.song.figure) continue;
    assert.equal(entry.song.beatsPerBar, f.beatsPerBar, `${entry.id}: metre not applied`);
    if (f.passes < 2) {
      assert.equal(entry.song.parts, undefined, `${entry.id}: one pass needs no parts`);
      continue;
    }
    const parts = entry.song.parts ?? [];
    const per = f.passesPerVerse ?? 1;
    assert.equal(parts.length, f.passes / per, `${entry.id}: parts`);
    const pass = parts[0].length / per;
    assert.ok(Number.isInteger(pass) && pass > 0, `${entry.id}: first part is not a whole number of passes`);
    assert.equal(entry.song.chords.length, pass * f.passes, `${entry.id}: expanded length`);
    const first = entry.song.chords.slice(0, pass);
    for (let p = 1; p < f.passes; p++) {
      assert.deepEqual(entry.song.chords.slice(p * pass, (p + 1) * pass), first, `${entry.id}: pass ${p + 1} differs from pass 1`);
    }
    assert.equal(parts.reduce((n, p) => n + p.length, 0), entry.song.chords.length, `${entry.id}: parts cover the song`);
    const lines = entry.song.lyricLines;
    if (lines) {
      assert.equal(lines.length, PD_LYRICS[entry.id].length * f.passes, `${entry.id}: lyric lines`);
      for (let i = 1; i < lines.length; i++) assert.ok(lines[i].at >= lines[i - 1].at, `${entry.id}: line ${i} out of order`);
      assert.ok(lines[lines.length - 1].at < entry.song.chords.length, `${entry.id}: last line past the end`);
    }
  }
});

test("a refrain sung between verses is labelled as a chorus", () => {
  const swing = PD_LIBRARY.find((e) => e.id === "swing-low")!.song;
  assert.deepEqual(swing.parts?.map((p) => `${p.name} ${p.n}/${p.of}`), ["Chorus 1/4", "Verse 1/3", "Chorus 2/4", "Verse 2/3", "Chorus 3/4", "Verse 3/3", "Chorus 4/4"]);
});
