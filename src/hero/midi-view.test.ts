import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HOME_COPY } from "../v2/home-copy.ts";
import { heroMidiView } from "./midi-view.ts";

const base = { status: "idle", hasDevice: false, checked: true, tried: false } as const;

test("the hero copy says MIDI and carries every new string", () => {
  assert.equal(HOME_COPY.hero.title, "Light up the keys");
  assert.equal(HOME_COPY.hero.line, "Plug in a MIDI keyboard and play, or tap the keys. Then pick a door.");
  assert.equal(HOME_COPY.hero.connected, "Keyboard connected. Play!");
  assert.equal(HOME_COPY.hero.connect, "Connect keyboard");
  assert.equal(HOME_COPY.hero.noKeyboard, "No keyboard found. Plug one in and try again.");
  assert.equal(HOME_COPY.hero.blocked, "MIDI was blocked. Allow it in the site settings.");
});

test("idle with Web MIDI: the button shows, the invite line stays, no note", () => {
  assert.deepEqual(heroMidiView(base), { showButton: true, busy: false, line: "invite", note: null });
});

test("no Web MIDI: no button and no note", () => {
  const v = heroMidiView({ ...base, status: "unsupported" });
  assert.equal(v.showButton, false);
  assert.equal(v.note, null);
  assert.equal(v.line, "invite");
});

test("the button waits for the already-granted check", () => {
  assert.equal(heroMidiView({ ...base, checked: false }).showButton, false);
});

test("requesting: the button is busy", () => {
  const v = heroMidiView({ ...base, status: "requesting", tried: true });
  assert.equal(v.showButton, true);
  assert.equal(v.busy, true);
});

test("ready with a bound device: button hidden, line says connected", () => {
  const v = heroMidiView({ ...base, status: "ready", hasDevice: true, tried: true });
  assert.deepEqual(v, { showButton: false, busy: false, line: "connected", note: null });
});

test("ready with no device: note only after the player tried, button stays for a retry", () => {
  const quiet = heroMidiView({ ...base, status: "ready" });
  assert.equal(quiet.note, null);
  const tried = heroMidiView({ ...base, status: "ready", tried: true });
  assert.equal(tried.note, "noKeyboard");
  assert.equal(tried.showButton, true);
  assert.equal(tried.line, "invite");
});

test("denied: the blocked note and the button to retry", () => {
  const v = heroMidiView({ ...base, status: "denied", tried: true });
  assert.equal(v.note, "blocked");
  assert.equal(v.showButton, true);
});

test("Hero renders the button from the view and is not behind a full-app flag", () => {
  const src = readFileSync(new URL("./Hero.tsx", import.meta.url), "utf8");
  assert.match(src, /className="v2-hero-midi"/);
  assert.match(src, /HOME_COPY\.hero\.connect\b/);
  assert.doesNotMatch(src, /PUBLIC_ONLY|features\./);
});
