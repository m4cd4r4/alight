import assert from "node:assert/strict";
import { test } from "node:test";
import {
  genreOf,
  GENRE_ORDER,
  GAMES_FILM_SONG_IDS,
  KIDS_SONG_IDS,
  knownFromLine,
  TUNES_YOU_KNOW,
} from "./genres.ts";
import { LIBRARY_SOURCES } from "./library-sources.ts";
import { PD_LIBRARY } from "./pd-library.ts";

test("every shipped library song is classified - none falls back to 'More'", () => {
  const uncategorised = PD_LIBRARY.filter((e) => genreOf(e.id) === "More").map((e) => e.id);
  assert.deepEqual(uncategorised, [], `uncategorised songs: ${uncategorised.join(", ")}`);
  // The timed demo lives in library.ts (not pd-library); confirm it is classified too.
  assert.notEqual(genreOf("amazing-grace"), "More");
});

test("genreOf only returns genres declared in GENRE_ORDER", () => {
  for (const entry of PD_LIBRARY) {
    assert.ok(GENRE_ORDER.includes(genreOf(entry.id)), `unknown genre for ${entry.id}`);
  }
});

test("every 'just for kids' pick resolves to a real, unique song", () => {
  // The 'Just for kids' shelf on Home. Songs live in PD_LIBRARY, plus the timed
  // demo 'amazing-grace' which lives in library.ts.
  const real = new Set([...PD_LIBRARY.map((e) => e.id), "amazing-grace"]);
  const missing = KIDS_SONG_IDS.filter((id) => !real.has(id));
  assert.deepEqual(missing, [], `kids picks not in the library: ${missing.join(", ")}`);
  assert.equal(new Set(KIDS_SONG_IDS).size, KIDS_SONG_IDS.length, "duplicate id in KIDS_SONG_IDS");
});

test("every 'games & film' pick resolves to a real, unique song", () => {
  const real = new Set([...PD_LIBRARY.map((e) => e.id), "amazing-grace"]);
  const missing = GAMES_FILM_SONG_IDS.filter((id) => !real.has(id));
  assert.deepEqual(missing, [], `games/film picks not in the library: ${missing.join(", ")}`);
  assert.equal(
    new Set(GAMES_FILM_SONG_IDS).size,
    GAMES_FILM_SONG_IDS.length,
    "duplicate id in GAMES_FILM_SONG_IDS",
  );
});

test("'just for kids' holds every Children's song, so Home can drop that genre shelf", () => {
  const kids = new Set(KIDS_SONG_IDS);
  const missing = PD_LIBRARY.map((e) => e.id).filter((id) => genreOf(id) === "Children's" && !kids.has(id));
  assert.deepEqual(missing, [], `Children's songs missing from KIDS_SONG_IDS: ${missing.join(", ")}`);
});

test("genre order is Children's, Classical, Folk, Carols, Hymns, More", () => {
  assert.deepEqual(
    [...GENRE_ORDER],
    ["Children's", "Classical", "Folk & traditional", "Carols", "Hymns & spirituals", "More"],
  );
});

test("every 'tunes you already know' id resolves to a real, unique song that keeps its genre", () => {
  const real = new Set([...PD_LIBRARY.map((e) => e.id), "amazing-grace"]);
  const ids = TUNES_YOU_KNOW.map((t) => t.id);
  const missing = ids.filter((id) => !real.has(id));
  assert.deepEqual(missing, [], `tunes not in the library: ${missing.join(", ")}`);
  assert.equal(new Set(ids).size, ids.length, "duplicate id in TUNES_YOU_KNOW");
  assert.equal(ids.length, 15);
  for (const t of TUNES_YOU_KNOW) {
    assert.ok(t.title.trim() && t.artist.trim(), `${t.id}: empty modern title or artist`);
    assert.match(t.source, /^https:\/\//, `${t.id}: evidence must be an https URL`);
    assert.equal(genreOf(t.id), "Classical", `${t.id}: stays in Classical`);
  }
});

test("the nod line reads exactly 'You may know it from: <title> by <artist>'", () => {
  assert.equal(
    knownFromLine({ title: "Memories", artist: "Maroon 5" }),
    "You may know it from: Memories by Maroon 5",
  );
});

test("every new 'tunes you already know' piece has a genre, a source record and a place on the shelf", () => {
  const NEW_IDS = [
    "largo-al-factotum",
    "clementi-sonatina-g",
    "rachmaninoff-concerto-2",
    "galop-infernal",
    "symphony-5",
    "faure-pavane",
    "string-quartet-k575",
    "dance-of-the-hours",
  ];
  assert.equal(new Set(NEW_IDS).size, NEW_IDS.length);
  const tuneIds = new Set(TUNES_YOU_KNOW.map((t) => t.id));
  for (const id of NEW_IDS) {
    assert.ok(PD_LIBRARY.some((e) => e.id === id), `${id}: not in the library`);
    assert.notEqual(genreOf(id), "More", `${id}: no genre`);
    assert.ok(LIBRARY_SOURCES.some((r) => r.id === id), `${id}: no source record`);
    assert.ok(tuneIds.has(id), `${id}: not on the tunes shelf`);
  }
});
