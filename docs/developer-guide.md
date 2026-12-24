# Alight developer guide

How to run Alight, what each part of the repository does, and how to test and release it. For how to use the app, see
[the user guide](user-guide.md).

Back to [the Alight README](../README.md).

## Contents

- [Run it locally](#run-it-locally)
- [Chords for any song](#chords-for-any-song)
- [Environment variables](#environment-variables)
- [The hosted build](#the-hosted-build)
- [The api functions and the password gate](#the-api-functions-and-the-password-gate)
- [The local chord service](#the-local-chord-service)
- [The hosted chord server](#the-hosted-chord-server)
- [Tests and checks](#tests-and-checks)
- [Project layout](#project-layout)
- [How a release export works](#how-a-release-export-works)

## Run it locally

You need Node.js 22.18 or newer (the `engines` field in `package.json`), because the tests and several scripts run
TypeScript files directly.

```
git clone https://github.com/m4cd4r4/alight
cd alight
npm install
npm run dev
```

`npm run dev` starts Vite, usually at `http://localhost:5173`. It has no other setup: a fresh clone works with no
`.env` file. The `predev` script runs `scripts/fetch-piano-samples.mjs --if-missing`, which downloads the piano sounds
(see [THIRD-PARTY.md](../THIRD-PARTY.md)) into `public/samples/` the first time. The folder is ignored by git. With no
network it prints a warning and starts without sound; `npm run fetch:samples` fetches them later.
`ALIGHT_SKIP_INSTRUMENTS=1` fetches the grand piano only and skips the six extra instruments.

Other scripts:

| Command | What it does |
|---|---|
| `npm run build` | Fetches the sounds, type-checks with `tsc -b`, then builds into `dist/` |
| `npm run preview` | Serves `dist/` |
| `npm run typecheck:api` | Type-checks `api/` on its own |
| `npm test` | Runs the unit tests, see [Tests and checks](#tests-and-checks) |
| `npm run helper` | Starts the local helper by itself |
| `npm run alight` | Starts the helper and Vite together, see below |
| `npm run library:sources` | Rewrites `docs/library/SOURCES.md` from `src/data/library-sources.ts` |
| `npm run voice:manifest` | Lists every instruction in Lessons and the file name its recording must have |
| `npm run check:public-bundle` | Builds the hosted build and checks it holds no full-app code |
| `npm run mic:fixtures`, `npm run mic:eval:beginner` | Download public piano recordings and run the microphone accuracy evaluation |

## Chords for any song

The full app works out the chords of any song from its title, a YouTube link or an audio file. It does the work on your own
machine, with `npm run alight`.

```
npm run alight
```

This starts two processes and stops both on Ctrl+C:

1. **The local helper**, `scripts/local-helper.mjs`, listening on `127.0.0.1:8474`.
2. **Vite**, which forwards every `/api/*` request to the helper.

`npm run alight` sets `ALIGHT_LOCAL_CHORDS=1` and `VITE_ALIGHT_LOCAL=1` for both. The first runs the chord model on this
machine; the second switches off the password screen. Do not set either by hand.

### What it needs

- **yt-dlp** and **FFmpeg** on your `PATH`.
- **The chord service**, a Python environment in `chord-service/.venv` with the chord model's dependencies.
  [The local chord service](#the-local-chord-service) says how to make it.

On Windows, `setup-all.ps1` does all of this in one go. It installs Git, Node.js, yt-dlp and FFmpeg with winget where they
are missing, runs `npm ci`, fetches the sounds and builds `chord-service/.venv` (about 1.5 GB), ending with a self-test.
It is safe to run again:

```
powershell -ExecutionPolicy Bypass -File setup-all.ps1
```

### What the helper serves

| Route | What it does |
|---|---|
| `POST /opening` | The title search in the song picker. Takes `{ "query": "<song and artist>" }` or `{ "videoId": "<an id from the other versions>" }`, finds the best YouTube match with yt-dlp, analyses it and returns the title, the chords and up to three other versions |
| `POST /api/analyze` | Takes `{ "youtubeUrl" }`, or `{ "audioBase64", "ext", "title", "artist" }` for an upload, and returns the same chord analysis the hosted function returns |
| `GET /api/youtube-search` | `?q=`, answered with yt-dlp's search, no API key |
| `POST /api/gate-verify` | Always answers `{ "ok": true }` |

Things to know:

- The helper listens on `127.0.0.1` only and refuses a browser request whose `Origin` is not `localhost` or `127.0.0.1`.
- The title search calls `http://127.0.0.1:8474/opening` directly (the address is in `src/youtube/title-chords.ts`).
  `ALIGHT_HELPER_PORT` changes the port the Vite proxy forwards `/api/*` to, so keep the default unless you change both.
- When analysing whole songs, videos longer than 15 minutes are refused. `ALIGHT_CLIP_SECONDS` limits the analysis to the first N seconds; the
  default, 0, analyses the whole song.
- A lookup is cached in `~/.alight/helper-cache-full.json` (or the file named by `ALIGHT_HELPER_CACHE`), so a repeat is
  instant. Audio is analysed from a temporary folder that is removed afterwards, and it is never served back to the browser.
- One analysis runs at a time. Locally, an analysis gives chords only, with no beat markers or synced lyrics.
- yt-dlp may be refused by YouTube ("confirm you're not a bot"); the helper then tells the user to upload the audio file.

### Using a remote chord server instead

`npm run helper` without `ALIGHT_LOCAL_CHORDS=1` sends each clip over `ssh` and `scp` to a machine that runs the hosted chord
server (see [The hosted chord server](#the-hosted-chord-server)). Set `ALIGHT_VPS` to `user@host`, with key-based login.
Without it, and without `ALIGHT_LOCAL_CHORDS=1`, the helper exits with a message.

## Environment variables

`.env.example` lists every variable. None is needed to run `npm run dev` or `npm run alight`. Vite reads `VITE_*` from
`.env` files (copy `.env.example` to `.env.local`); the others come from the process environment, or the Vercel project
settings. Never put a password in a `VITE_` variable: Vite copies it into the public JavaScript.

| Variable | Read by | What it does |
|---|---|---|
| `VITE_ALIGHT_GATE` | the browser build | `1` shows a password screen before the app. Unset means no screen |
| `VITE_ALIGHT_LOCAL` | the browser build | `1` is local mode and hides the password screen. Set by `npm run alight` |
| `VITE_PUBLIC_ONLY` | the browser build | `1` is the hosted build: library, paste, Play, Theory and Lessons only |
| `VITE_STATS_SRC`, `VITE_STATS_HOST`, `VITE_STATS_ID`, `VITE_STATS_DOMAIN` | the browser build | Visit counts for a hosted build (see [Visit counts](#visit-counts)). Not in `.env.example` |
| `ALIGHT_LOCAL_CHORDS` | helper, Vite | `1` recognises chords on this machine. Set by `npm run alight` |
| `ALIGHT_LOCAL_PYTHON` | helper | A Python to use instead of `chord-service/.venv` (not in `.env.example`) |
| `ALIGHT_HELPER_PORT` | helper, Vite | The helper's port, 8474 by default |
| `ALIGHT_VPS` | helper | `user@host` of a remote chord server, used when `ALIGHT_LOCAL_CHORDS` is not `1` |
| `ALIGHT_CLIP_SECONDS` | helper | Analyse only the first N seconds. 0 or unset means the whole song |
| `ALIGHT_HELPER_CACHE` | helper | The file the helper keeps looked-up chords in |
| `ALIGHT_SKIP_INSTRUMENTS` | `fetch-piano-samples.mjs` | `1` skips the extra instrument soundfonts |
| `ALIGHT_PASSWORD` | `api/` | The password checked by `api/gate-verify.ts` and on every gated call. Unset means the gated routes refuse every request |
| `CHORDMINI_URL` | `api/analyze.ts` | Base URL of the chord server that `api/analyze.ts` forwards audio to |
| `CHORDMINI_TOKEN` | `api/analyze.ts` | The bearer token that server expects |
| `YOUTUBE_API_KEY` | `api/youtube-search.ts` | A YouTube Data API v3 key |
| `MIC_CHROMA_OPTS`, `MIC_MATCH_OPTS` | `scripts/mic/` | JSON overrides for the pitch-detection and note-matching settings, for example `{"noiseMult":2}` |

## The hosted build

`VITE_PUBLIC_ONLY=1 npm run build` makes the hosted build: the song library, the chord-sheet paste box, Play, Theory and
Lessons, and nothing that needs the helper, the chord service or a Google API. `src/config.ts` reads the flag and `src/features.ts` is
the one place that says what the build keeps:

| Feature | In the hosted build |
|---|---|
| Title search in the song picker (`TITLE_SEARCH`) | Left out. The picker (`/songs`) shows "Pick a song and play it" and a link to Find a song. The four doors on `/` are the same in both builds |
| YouTube search (`YOUTUBE_SEARCH`) | Left out |
| YouTube link and audio upload (`MEDIA_IMPORT`) | Left out |
| "Not this version?" (`VERSION_PICKER`) | Left out |
| `/s/<videoId>` shared songs (`SHARED_SONGS`) | Left out. The path redirects to Home |
| Password screen | Never shown |

Each constant is a bare `!PUBLIC_ONLY`, so the bundler removes the full-only components and their `/api` calls from the
public bundle. An object or a function call would not be removed, so keep new switches in the same shape.
`src/features.test.ts` keeps the constants in step with `featuresFor()`. `npm run check:public-bundle` builds the hosted
build into a temporary folder and fails if any built file still holds `/api/analyze`, `/api/youtube-search`,
`/api/gate-verify`, `127.0.0.1:8474` or `x-alight-gate`.

### Visit counts

`src/stats.ts` can count visits with an [Umami](https://umami.is) server. It adds the script only when `VITE_PUBLIC_ONLY=1`
and all four settings are present at build time:

- `VITE_STATS_SRC`: the address of the Umami script.
- `VITE_STATS_HOST`: the address the script sends to, without `/api/send`.
- `VITE_STATS_ID`: the website id in Umami.
- `VITE_STATS_DOMAIN`: the one hostname to count, so previews and localhost are left out.

Only page opens are sent. Addresses are cut down to the section first, so `/song/amazing-grace` is counted as `/song`, and
the site a visitor came from is cut down to its origin. The script honours Do Not Track.

`vercel.json` rewrites every path except `/api/` to `index.html`, so deep links such as `/song/amazing-grace` work.

## The api functions and the password gate

`api/` holds three Vercel functions, written in TypeScript, with shared code in `api/_lib/`.

| Function | What it does |
|---|---|
| `api/analyze.ts` | `POST`. Takes a YouTube URL or an uploaded audio file (base64 inside the JSON body, up to about 3.2 MB decoded) and forwards it to the chord server at `CHORDMINI_URL` with `CHORDMINI_TOKEN`. Returns the chords and beats, and for uploads, synced lyrics. A YouTube recording is analysed and discarded: it is never served back, and its lyrics are never fetched. Limited to 5 analyses per 10 minutes for each client address |
| `api/youtube-search.ts` | `GET ?q=`. Calls the YouTube Data API with `YOUTUBE_API_KEY` and returns up to 12 embeddable videos |
| `api/gate-verify.ts` | `POST { "password" }`. Answers `{ "ok": true or false }`. Limited to 20 requests per 10 minutes for each client address |

### The gate

The password screen is optional. A deployment that wants one builds with `VITE_ALIGHT_GATE=1` and sets `ALIGHT_PASSWORD`
on the server. The screen is shown only when `VITE_ALIGHT_GATE` is `1` and neither `VITE_ALIGHT_LOCAL` nor
`VITE_PUBLIC_ONLY` is on (`gateRequired()` in `src/gate.ts`).

- The browser sends the typed password to `POST /api/gate-verify`. The comparison happens on the server, against
  `ALIGHT_PASSWORD`, which never reaches the browser.
- After a correct answer the browser keeps the password in local storage (`alight:gate`) and sends it as the
  `x-alight-gate` header on each gated call. `analyze` and `youtube-search` check it again on every request, so a stale or
  edited value fails there. A 401 clears the stored value and the screen asks again.
- The check (`api/_lib/gate.ts`) hashes both values with SHA-256 and compares them in constant time, so the length of the
  password is not revealed.
- It fails closed: with `ALIGHT_PASSWORD` unset or blank, the gated routes answer 503 and nothing opens them. There is no
  default password.
- Wrong passwords count against a per-address limit of 20 in 10 minutes, after which the endpoint stops comparing. The
  limits are kept in memory in each warm instance, so they slow a single client down; they are not a shared limit. A long,
  random password is what stops guessing.

The gate is a deterrent, not a full account system. If you need real accounts, put the app behind your own sign-in.

## The local chord service

`chord-service/` runs chord recognition on your own machine.

- `recognise.py <audio file> [chord_dict]` prints one JSON object on standard output: `{ "success": true, "chords":
  [{ "start", "end", "chord", "confidence" }] }`, plus a few extra fields. Logs and warnings go to standard error. The chord dictionaries are
  `full` (the default), `ismir2017`, `submission` and `extended`; any other name falls back to `full`.
- `model/` is the vendored Chord-CNN-LSTM model, with its trained weights. Its licence, source and credit are in
  [THIRD-PARTY.md](../THIRD-PARTY.md).
- `requirements.txt` pins the Python packages. CPU-only PyTorch is installed first, from the PyTorch CPU index.
- `setup.ps1` (Windows PowerShell) finds or installs Python 3.11 to 3.13, makes `chord-service/.venv`, installs the
  packages and runs a self-test on a generated tone.

The helper looks for `.venv/Scripts/python.exe`, then `.venv/bin/python`, then `ALIGHT_LOCAL_PYTHON`. On macOS or Linux,
make the environment by hand: create `chord-service/.venv` with Python 3.11 to 3.13, install CPU PyTorch from
`https://download.pytorch.org/whl/cpu`, then `pip install -r chord-service/requirements.txt`. Check it with
`chord-service/.venv/bin/python chord-service/recognise.py <any audio file>`.

## The hosted chord server

`deploy/chordmini/` holds what is needed to run a chord server that `api/analyze.ts` can call. It builds on the
ChordMini Python backend, which is not in this repository: the files here are copied into that backend's tree and add to it
without editing it.

| File | What it is |
|---|---|
| `Dockerfile` | A CPU-only image: Chord-CNN-LSTM for chords, madmom for beats, LRCLIB for synced lyrics, yt-dlp for downloads. Built with the backend as its build context |
| `alight_ingest.py` | One extra route, a YouTube audio download, added as a Flask blueprint |
| `alight_app.py` | The Gunicorn entry point that registers that route on the backend's app |
| `run.sh` | The container run command: bound to localhost, with memory and CPU limits |
| `nginx-chordmini.conf` | The public entry: HTTPS, a bearer-token check and a request-rate limit. Replace `__TOKEN__` and the example host name before use |
| `endpoint_test.sh`, `pipeline_test.sh` | Smoke tests, run inside the container |

The download route has no sign-in of its own and runs yt-dlp. The container must listen on localhost only, behind the
token check in the nginx configuration, and must never be exposed on its own. The hosted functions in `api/` hold the token
on the server, so it never reaches the browser.

## Tests and checks

```
npm test
```

`npm test` runs Node's built-in test runner (`node --test`) over the unit tests listed in the `test` script. There is no
test framework to install. The tests cover the chord parser, voicing, transposition, the staff and four-bar staff geometry, broken chords and left-hand chords under a
melody, song forms (verses, parts and time signatures), the song library and its source table, the audio scheduler,
play-along timing, the Home hero's keys, chord naming, the Free play held notes and staff spelling, the note-name display, the Play feature reveal, the Theory pages and pictures, Lessons (the
course content, the walk through a part, timing, progress and the voice lines), the microphone and MIDI scoring including small keyboards, the helper and its
cache, the api functions, the gate and the build switches.

Other checks:

- `npm run build` type-checks the app and builds it.
- `npm run typecheck:api` type-checks `api/`.
- `node scripts/free-play-check.mjs <base URL> <CDP endpoint>` checks the Free play screen in a real browser, see [Free play](#free-play).
- `npm run check:public-bundle` checks the hosted build, see [The hosted build](#the-hosted-build).
- `node scripts/accuracy/run.mjs` scores the chord recognition on a list of songs against recorded chords. It needs the same
  tools as the helper.
- `lighthouserc.json` holds the Lighthouse limits for the built app (a performance score of at least 0.95).

`docs/library/SOURCES.md` is checked against `src/data/library-sources.ts` by a test. After changing the library sources, run
`npm run library:sources` and commit the file.

## Project layout

| Path | What is in it |
|---|---|
| `src/App.tsx`, `src/router.ts` | The routes and a small History-API router with no dependency |
| `src/v2/` | Home's four doors (`Doors.tsx`, with the routes and labels in `doors-list.ts`), the song picker (`Home.tsx`), the Play view, the shell, and the small controls (knob, segmented control, pill select, transport pill). `reveal.ts` holds the order in which a new device is shown Play's features, and `useIntroReveal.ts` is Play's side of it |
| `src/hero/` | The glass piano keys above Home's doors. A still picture paints first and the three.js scene (`scene.ts`) loads on the visitor's first move, touch or key. `framing.ts` places the camera, at rest and tipped towards the player when a MIDI keyboard is connected. `HeroStatic.tsx` shows the still pictures without WebGL, and `keys.ts` maps computer keys to notes |
| `src/freeplay/` | The Free play screen. `FreePlay.tsx` is the screen and `FreePlayStaff.tsx` draws its staff. `held.ts` is the pure state of the notes held (per source: MIDI, pointer, computer keys), the chord kept on screen and the left and right hand split. `staff-notes.ts` turns the held notes into grand-staff notes and spells them by the chord name, and `keyLabels` spells the lit key labels the same way. `copy.ts` holds every string on the screen |
| `src/theory/` | The Theory guide: the route and reader, the five pages as data (`content/`), the pictures and the models they draw from (`pictures/`, `kit/`), and the book icon |
| `src/components/` | The keyboards, the chord label, the four-bar staff (`BarStaff.tsx`) and the All chords grid (`ChordStrip.tsx`), the Find a song screen and the password screen. `PageBrand.tsx` is the logo that hides while someone plays (its rules are in `quiet.ts`) |
| `src/lessons/` | Lessons. `course/map.ts` lists the 24 lessons, and a lesson opens once `course/content.ts` has it. `course/PartView.tsx` runs one part, `course/walk.ts` holds the rules at the learner's pace, `course/timing.ts` the rules with the beat, and `course/store.ts` what is saved. `voice-lines.ts` and `voice-player.ts` handle the recordings |
| `src/data/` | The song library, its lyrics, verses and sources, the genre shelves and the Tunes you already know list |
| `src/music/` | Chord parsing, voicing, transposition, staff and four-bar staff geometry, chord pads, chord naming (`chord-name.ts`), note sequences, broken chords, left-hand chords under a melody, song forms, and the hand and keyboard ranges |
| `src/audio/`, `src/play/` | The sound engine, the instruments, the metronome, and the play-along clock. `sustain.ts` holds the rules for how long a played key sounds (the setting, the pedal, each input's held keys); every key a person plays goes through `keys` in `engine.ts`, and what the app plays goes through `playNote` and `playChord` |
| `src/midi/`, `src/mic/` | Web MIDI input (`useMidiConnect.ts` is the connect flow Home's hero, Free play and songs share), and microphone input with its pitch analysis and matching. `src/midi/fold.ts` matches notes by name for keyboards of 25, 32 and 37 keys, and moves a lit note into a small keyboard's span |
| `src/youtube/` | The client for the helper and the hosted analysis, and title cleaning |
| `src/styles/` | The stylesheets and the self-hosted fonts |
| `api/` | The three Vercel functions and their shared code |
| `scripts/` | The helper, `npm run alight`, the sound download, the evaluation scripts, and `free-play-check.mjs` (a browser check of the Free play screen) |
| `chord-service/` | The local chord recognition |
| `deploy/chordmini/` | The hosted chord server |
| `public/` | Icons, the web manifest and the hero stills (`public/hero/`, made by `scripts/hero-poster.mjs`). `public/samples/` holds the downloaded sounds |
| `setup-all.ps1` | One-time Windows setup |

Lessons recordings go in `src/lessons/voice/`. A recording's file name is `<line id>.<hash of the words>.mp3`, so an edited
line stops using its old recording until it is recorded again. `npm run voice:manifest` lists what is still to record.

The app is React 18 with TypeScript and Vite. Chords are read and voiced with `tonal`, and sounds are played with `smplr`.
Routes are `/` (Home: the four doors), `/songs` (the song picker the Songs door opens), `/free-play` (Free play), `/theory` (the five pages) and
`/theory/:page` (one page, with a section by hash such as `/theory/keyboard#middle-c`), `/find` (Find a song),
`/song/:slug` (a library song), `/s/:videoId` (a shared analysed song, full app only), `/play` (a pasted or looked-up
song held in memory), `/lessons` and `/lessons/:id`. The Play view in
`src/v2/PlayView.tsx` keeps a fixed order for the first sound: gesture, then prime or arm the audio, then wait for the
piano if it is still loading. Do not reorder it, because browsers start audio only from a gesture.

### Chord names

`nameChord(notes, opts?)` in `src/music/chord-name.ts` names whatever is held. `notes` are sharp-spelled scientific pitch
(`C#4`, as `src/midi/decode.ts` gives) in any order, and octave doublings collapse to pitch classes. `opts.bass` is
`"lowest"` (the default: the lowest note is the bass, so a non-root bass gives a slash chord such as `C/E`) or `"none"`
(no bass, so C-E-G-A names Am7, not C6). It returns `null` when nothing is held, otherwise one of:

| `kind` | Fields | Example |
|---|---|---|
| `chord` | `symbol`, `name`, `root`, optional `bass` | `Am7`, "A minor 7" |
| `interval` | `notes`, `name` | C and G: "a fifth" |
| `note` | `note` | one pitch class |
| `notes` | `notes` | a cluster with no name |

`symbol` is in the app's own form, so `spellChord` and `prettify` read it. Roots are spelled by the chord-pads table
(C Db D Eb E F F# G Ab A Bb B), with C#m, F#m and G#m as the usual minor sharp roots. The names come from `tonal`'s
`Chord.detect`, with the readings ranked in `chord-name.ts`. `src/music/chord-name.test.ts` covers every triad and seventh in
all 12 keys, inversions, doubled octaves and the no-bass mode.

### Free play

`/free-play` is its own lazy chunk (`loadFreePlay` in `src/App.tsx`) and uses no `/api` route, so it is in both builds.
`scripts/free-play-check.mjs <base URL> <CDP endpoint>` drives the screen in a browser started with remote debugging, with
`navigator.requestMIDIAccess` and `navigator.permissions.query` stubbed. It plays chords through the stub and checks the lit
keys, the chord name, the staff heads and the dimmed last chord. It also checks that no MIDI request is made while
permission is still "prompt".

## How a release export works

A release is a copy of the repository made by a script, so that only files meant to be public leave it. In a development
checkout the script is `release/export.mjs`:

```
node release/export.mjs --ref <tag or branch> [--out <folder>] [--terms <file>] [--dry]
```

1. It reads the list of paths in `release/allowlist.json` at the chosen commit and takes only those out of `git archive`,
   never from the working folder. A folder takes everything under it, and a path starting with `!` leaves a file or folder
   out of a listed folder. Some names are never shipped, even if listed.
2. It copies `release/public/` over the top, to the root of the export. The README, the guides, the changelog and the
   notices live there, and a path such as `release/public/docs/img/play.jpg` becomes `docs/img/play.jpg`.
3. **The leak scan** reads every file name and every text file against a list of terms kept outside the repository
   (`--terms` names another file) and a set of built-in patterns for IP addresses, local drive paths, user folders and email
   addresses. A hit names the file and line, never the matched text.
4. **The docs check** (`release/check-docs.mjs`) checks every Markdown file: each `#` link must match a heading, each
   relative link and image must exist in the export, and a document with a Contents section must list every other section.
   `node release/check-docs.mjs --repo` checks `release/public/` on its own while you write.
5. If anything fails, nothing is written. Otherwise the folder is written to `out/alight-<ref>` (or `--out`), and `--dry`
   stops after the checks and lists the files.

`release/check-links.mjs` checks the links in an exported folder, and `release/*.test.mjs` test the export tooling.

The doc screenshots are made by `release/capture-docs.mjs`, which drives a real browser over the Chrome DevTools Protocol and
needs the app served:

```
APP_URL=http://localhost:5173 CDP_URL=http://127.0.0.1:9222 node release/capture-docs.mjs [name]
```

It seeds the saved data the app keeps in the browser, including which Play features are revealed, takes each shot at 1280 by 800 (or 390 by 844 for the phone shots)
and writes JPEGs to `release/public/docs/img/`. It prints `name ok` or `name FAIL <reason>` for each shot and exits non-zero
if any failed.
