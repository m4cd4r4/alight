# Third-party files

Alight uses a trained chord-recognition model, piano and instrument sounds, three fonts, a handful of npm packages and a
library of public-domain songs. Each keeps its own licence. Alight itself is under the AGPL-3.0 (the `LICENSE` file).

## Contents

- [Shipped in this repository](#shipped-in-this-repository)
- [Fetched when you set up](#fetched-when-you-set-up)
- [npm packages](#npm-packages)
- [Installed for local chord recognition](#installed-for-local-chord-recognition)
- [Used to build the hosted chord server](#used-to-build-the-hosted-chord-server)
- [Evaluation recordings](#evaluation-recordings)
- [The song library](#the-song-library)

## Shipped in this repository

| What | Made by | Licence | Source | Licence file here | Used in |
|---|---|---|---|---|---|
| Chord-CNN-LSTM model, with its trained weights and its `mir` helper package | Music X Lab | MIT | The paper: [Large-Vocabulary Chord Transcription via Chord Structure Decomposition](https://archives.ismir.net/ismir2019/paper/000078.pdf) (ISMIR 2019) | `chord-service/model/LICENSE` | Local chord recognition, `chord-service/` |

- The model lives under `chord-service/model/`. `chord-service/recognise.py`, which runs it, is Alight's own. The MIT licence
  needs its copyright notice kept with the code, so the licence file stays beside it.
- The five trained weight files are in `chord-service/model/cache_data/`, and the chord lists and templates are in
  `chord-service/model/data/`.
- Everything else in this repository is Alight's own work, under the AGPL-3.0 (the `LICENSE` file), apart from the packages and
  downloads listed below.

## Fetched when you set up

`scripts/fetch-piano-samples.mjs` downloads sounds into `public/samples/` the first time you run `npm run dev`,
`npm run alight` or `npm run build`. They are not stored in this repository, and the folder is ignored by git.

| What | Made by | Licence | Source | Used in |
|---|---|---|---|---|
| Splendid Grand Piano samples, converted to Ogg and M4A | Recorded by Akai and released as public domain; mapped and converted by the SFZ Instruments project | Public domain | [github.com/smpldsnds/sfzinstruments-splendid-grand-piano](https://github.com/smpldsnds/sfzinstruments-splendid-grand-piano) | The Grand sound |
| MusyngKite soundfont: electric piano, nylon guitar, steel guitar, string ensemble, drawbar organ and marimba, as MP3 | Musyng Kite, packaged by the MIDI.js soundfonts project | CC BY-SA 3.0 | [github.com/gleitz/midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts) | E-Piano, Nylon, Steel, Strings, Organ and Marimba |

- The grand piano is fetched in two formats because Safari cannot play Ogg: Ogg for most browsers, M4A for Safari.
- The six extra instruments are fetched unless you set `ALIGHT_SKIP_INSTRUMENTS=1`. Each one loads in the browser only when
  you pick it.
- The soundfont is under a share-alike licence. If you pass the sound files on, keep their licence with them.
- The sounds are played with smplr, listed under npm packages.

## npm packages

The packages the built app contains:

| Package | Version | Licence | Used for |
|---|---|---|---|
| react, react-dom | 18.3 | MIT | The interface |
| smplr | 0.26 | MIT | Playing the piano and instrument samples |
| tonal | 6.4 | MIT | Reading and building chords |
| @fontsource/spectral | 5.2 | SIL OFL 1.1 | The display font |
| @fontsource/atkinson-hyperlegible | 5.2 | SIL OFL 1.1 | The text font |
| @fontsource/geist-mono | 5.2 | SIL OFL 1.1 | Numbers and note names |

- The three fonts are Spectral (Production Type), Atkinson Hyperlegible (Braille Institute of America) and Geist Mono
  (Vercel). Only the Latin and Latin Extended parts are used, and Vite bundles them into the build, so the app makes no
  request to a font service. Each package carries its own licence file.
- The build tools (Vite, TypeScript, the React plugin and the Vercel types) are development dependencies and are not part of
  the built app. `package-lock.json` lists every package and its version.

## Installed for local chord recognition

`chord-service/setup.ps1` installs these into `chord-service/.venv` on your machine from PyPI. They are not shipped here.
`chord-service/requirements.txt` pins the versions.

| Package | Licence |
|---|---|
| PyTorch (CPU build) | BSD-3-Clause |
| NumPy, SciPy, scikit-learn, joblib, h5py, soundfile | BSD-3-Clause |
| librosa | ISC |
| numba | BSD-2-Clause |
| pretty_midi, mir_eval, pydub | MIT |
| audioop-lts (Python 3.13 and newer) | PSF |

The local helper also calls two programs you install yourself: [yt-dlp](https://github.com/yt-dlp/yt-dlp) (Unlicense) and
[FFmpeg](https://ffmpeg.org) (LGPL or GPL, depending on the build you install).

## Used to build the hosted chord server

`deploy/chordmini/` builds a chord server on top of the ChordMini Python backend. Building the image downloads that
backend, madmom (beat detection), PyTorch, yt-dlp and Deno, and the server calls the LRCLIB lyrics service for uploaded
files. None of them is in this repository, and each has its own licence. Check them before you run the server for anything
beyond personal use: in particular, madmom's trained models are released for non-commercial use.

## Evaluation recordings

The microphone evaluation (`npm run mic:fixtures`, `npm run mic:eval:beginner`) downloads public piano recordings into
`.cache/` when you run it: a FreePats upright piano, a Yamaha upright piano from the Versilian Community Sample Library
(CC0 1.0), and a public-domain recording of Bach's Prelude in C major (BWV 846) from Wikimedia Commons. The pages and
download addresses are in `scripts/mic/fixtures.ts`. Nothing from them is stored in the repository or built into the app.

## The song library

The built-in library has 103 songs. Every one is public domain, and the source for each is recorded in
[the library sources](docs/library/SOURCES.md): who wrote the music and the words, when it was first published, the
public-domain basis and a link to the evidence.

- **Music.** The chords of each song were written by hand for Alight. A chord progression is not protected by copyright.
  No recording or sheet music is included. Melody notation is included only for the pieces that play note by note, each
  read from a public-domain score: some classical pieces, the traditional tunes of Twinkle Twinkle Little Star and Amazing
  Grace, and the short tunes in the Lessons.
- **Words.** Lyrics are included only when a public-domain printing of the text, or a close match, was found, and its author
  died before 1955 (Australia) or the text was published before 1930 (United States). 52 songs have lyrics. The other 51
  are chords only.
- **Lessons.** The tunes are Hot Cross Buns, Au Clair de la Lune, Lightly Row, Mary Had a Little Lamb, Ode to Joy, Row, Row,
  Row Your Boat, London Bridge and the refrain of Jingle Bells. Every arrangement is original.
  Some show their traditional words under the notes.

Songs brought in from YouTube or an audio file are analysed on your machine, kept only as titles, artists and chords, and
never include the recording or its lyrics.
