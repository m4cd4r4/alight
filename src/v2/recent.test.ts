import { test } from "node:test";
import assert from "node:assert/strict";
import type { Timeline } from "../music/timeline.ts";
import type { Song } from "../music/types.ts";
import {
  addSearch,
  addSong,
  EMPTY,
  findSong,
  fromRecentSong,
  MAX_SEARCHES,
  MAX_SONGS,
  parse,
  readRecent,
  recordLoad,
  recordSearch,
  requestResume,
  RESUME_WINDOW_MS,
  savePosition,
  takeResume,
  toRecentSong,
  type KV,
} from "./recent.ts";

const song = (title: string, artist = "Someone"): Song => ({ title, artist, capoNote: "", chords: ["C", "G", "Am", "F"] });

const timeline: Timeline = {
  duration: 8,
  chords: [
    { symbol: "C", start: 0, end: 2 },
    { symbol: "G", start: 2, end: 4 },
  ],
  lyrics: [{ time: 0, text: "a lyric that must not be stored" }],
  beats: { bpm: 120, times: [0, 0.5, 1], timeSignature: "4/4" },
  source: "analysis",
};

function fakeStore(initial: string | null = null): KV & { value: string | null } {
  return {
    value: initial,
    getItem() {
      return this.value;
    },
    setItem(_k: string, v: string) {
      this.value = v;
    },
  };
}

test("toRecentSong keeps chords and timings, drops lyrics and beats", () => {
  const r = toRecentSong({ ...song("Wild Horses"), lyricLines: [{ text: "x", at: 0 }] }, timeline);
  assert.deepEqual(r.chords, ["C", "G", "Am", "F"]);
  assert.equal(r.timed?.chords.length, 2);
  const json = JSON.stringify(r);
  assert.ok(!json.includes("lyric"));
  assert.ok(!json.includes("bpm"));
});

test("fromRecentSong rebuilds a playable song and timeline", () => {
  const { song: s, timeline: t } = fromRecentSong(toRecentSong(song("Imagine"), timeline));
  assert.equal(s.title, "Imagine");
  assert.equal(t?.chords[1].symbol, "G");
  assert.deepEqual(t?.lyrics, []);
  assert.equal(fromRecentSong(toRecentSong(song("Imagine"), null)).timeline, null);
});

test("addSong puts the newest first, de-dupes by title and artist, caps the list", () => {
  let s = EMPTY;
  for (let i = 0; i < MAX_SONGS + 3; i++) s = addSong(s, toRecentSong(song(`Song ${i}`), null));
  assert.equal(s.songs.length, MAX_SONGS);
  assert.equal(s.songs[0].title, `Song ${MAX_SONGS + 2}`);
  s = addSong(s, toRecentSong(song("song 5 "), null));
  assert.equal(s.songs[0].title, "song 5 ");
  assert.equal(s.songs.filter((x) => x.title.trim().toLowerCase() === "song 5").length, 1);
});

test("addSearch ignores blanks, de-dupes case-insensitively, caps the list", () => {
  let s = addSearch(EMPTY, "   ");
  assert.deepEqual(s.searches, []);
  s = addSearch(s, "Let It Be");
  s = addSearch(s, "Imagine");
  s = addSearch(s, "let  it be");
  assert.deepEqual(s.searches, ["let it be", "Imagine"]);
  for (let i = 0; i < 10; i++) s = addSearch(s, `q${i}`);
  assert.equal(s.searches.length, MAX_SEARCHES);
});

test("parse never throws and keeps only well-formed parts", () => {
  assert.deepEqual(parse(null), EMPTY);
  assert.deepEqual(parse("not json"), EMPTY);
  assert.deepEqual(parse("42"), EMPTY);
  const raw = JSON.stringify({
    songs: [toRecentSong(song("Good"), timeline), { title: 1 }, { ...toRecentSong(song("Bad"), null), timed: { chords: "x" } }],
    searches: ["ok", 3],
    last: { title: "Good", artist: "Someone", libraryId: null },
  });
  const s = parse(raw);
  assert.deepEqual(s.songs.map((x) => x.title), ["Good"]);
  assert.deepEqual(s.searches, ["ok"]);
  assert.equal(s.last?.title, "Good");
  assert.equal(parse(JSON.stringify({ last: { title: "x" } })).last, null);
});

test("recordLoad: a library song is only last played, a lookup also joins the list", () => {
  const store = fakeStore();
  recordLoad(song("Amazing Grace"), null, "amazing-grace", store, 7);
  let s = readRecent(store);
  assert.equal(s.songs.length, 0);
  assert.deepEqual(s.last, { title: "Amazing Grace", artist: "Someone", libraryId: "amazing-grace", when: 7 });

  recordLoad(song("Wild Horses", "The Rolling Stones"), timeline, null, store);
  s = readRecent(store);
  assert.equal(s.songs[0].title, "Wild Horses");
  assert.equal(s.last?.libraryId, null);
  assert.equal(findSong(s, s.last!)?.timed?.chords.length, 2);
});

test("recordSearch persists through the store", () => {
  const store = fakeStore();
  recordSearch("Let It Be Beatles", store);
  assert.deepEqual(readRecent(store).searches, ["Let It Be Beatles"]);
  assert.deepEqual(JSON.parse(store.value!).searches, ["Let It Be Beatles"]);
});

test("storage failures fall back to empty and never throw", () => {
  const broken: KV = {
    getItem() {
      throw new Error("denied");
    },
    setItem() {
      throw new Error("quota");
    },
  };
  assert.deepEqual(readRecent(broken), EMPTY);
  assert.doesNotThrow(() => recordSearch("x", broken));
  assert.deepEqual(readRecent(null), EMPTY);
});

test("savePosition stores the chord index for the current song only", () => {
  const store = fakeStore();
  recordLoad(song("Wild Horses", "The Rolling Stones"), timeline, null, store);
  savePosition({ title: "Other", artist: "X" }, 5, 9, store);
  assert.equal(readRecent(store).last?.position, undefined);
  savePosition({ title: "Wild Horses", artist: "The Rolling Stones" }, 3, 9, store);
  assert.deepEqual([readRecent(store).last?.position, readRecent(store).last?.total], [3, 9]);
});

test("reopening the same song keeps its position, a different song resets it", () => {
  const store = fakeStore();
  const wh = song("Wild Horses", "The Rolling Stones");
  recordLoad(wh, timeline, null, store);
  savePosition(wh, 3, 9, store);
  recordLoad(wh, timeline, null, store);
  assert.equal(readRecent(store).last?.position, 3);
  recordLoad(song("Imagine", "John Lennon"), timeline, null, store);
  assert.equal(readRecent(store).last?.position, undefined);
});

test("takeResume resumes only shortly after requestResume, for the same song", () => {
  const store = fakeStore();
  const wh = song("Wild Horses", "The Rolling Stones");
  recordLoad(wh, timeline, null, store);
  savePosition(wh, 4, 9, store);
  requestResume(0);
  assert.equal(takeResume(song("Imagine", "John Lennon"), store, 100), 0);
  assert.equal(takeResume(wh, store, 100), 4);
  assert.equal(takeResume(wh, store, 200), 4);
  assert.equal(takeResume(wh, store, RESUME_WINDOW_MS + 1), 0);
});

test("takeResume starts from the top when the song's length changed since the save", () => {
  const store = fakeStore();
  const wh = song("Wild Horses", "The Rolling Stones");
  recordLoad(wh, timeline, null, store);
  savePosition(wh, 4, 9, store);
  requestResume(0);
  assert.equal(takeResume(wh, store, 100, 9), 4);
  assert.equal(takeResume(wh, store, 100, 54), 0);
});
