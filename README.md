# Alight

[![Play in the browser](docs/img/button-play.svg)](https://alightpiano.com)
[![Download and install locally](docs/img/button-install.svg)](#run-it)

Alight shows the chords of a song one at a time and lights up the piano keys for each hand, so you can play along. It
comes with a free library of public-domain songs, a chord-sheet paste box, a short picture guide to music and
a beginner piano course. It runs in a web browser, on your own computer.

<a href="https://youtu.be/OhmdCwgV__c">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/img/film.jpg">
    <img src="docs/img/film.webp" width="100%" alt="A glass piano keyboard seen from above, blue keys on the left and orange on the right. Keys light up as they sound, and ribbons of light rise from them into a slow spiral.">
  </picture>
</a>

**[Watch the film](https://youtu.be/OhmdCwgV__c)** (45 seconds, with sound):
Ode to Joy on the glass keys, with parts of the app at work as they pass.

In development since May 2026. It is free software under the AGPL-3.0 licence.

**[Download the latest release](https://github.com/m4cd4r4/alight/releases/latest)**, or clone the repository, and
follow [Run it](#run-it).

Parents and beginners: **[the user guide](docs/user-guide.md)** shows every screen and what each control does, with
pictures. Developers: **[the developer guide](docs/developer-guide.md)**.

## Contents

- [What it does](#what-it-does)
- [Run it](#run-it)
- [The hosted build](#the-hosted-build)
- [Saved in your browser](#saved-in-your-browser)
- [Contributing and security](#contributing-and-security)
- [Licence](#licence)

## What it does

### Home

A row of glass piano keys you can play, and four doors under it: Lessons, Theory, Songs and Free play. **Resume**
takes you back to the lesson, Theory section or song you used last, and a ring on each door shows your progress. The Songs door opens the song picker, with search, your songs and the song
shelves. The Free play door opens a screen with no song: play any notes and see them on the keys and a staff, with the chord named.

![Home: the glass piano keys, the Resume button and the four doors](docs/img/home.jpg)

How each part works: [Home in the user guide](docs/user-guide.md#home).

### Play

The chord on the screen, written on a four-bar staff, with both hands lit on the keyboards and a row of one-tap chords
for the key. Songs play all their verses, labelled such as Verse 2 of 4. Step through with Space and the arrow keys, or
press Play and let the song move on by itself. Six songs play their real melodies, Twinkle Twinkle Little Star, Jingle
Bells and Ode to Joy among them, and a Broken chords switch plays each chord one note at a time.

On a new device Play starts with only the keys, the staff and one button. Each song you finish shows one more feature,
until the whole screen is there. A Show everything switch shows it all at once.

![Play: the chord, the four-bar staff, the lyric line and both hands lit on the keyboards](docs/img/play.jpg)

How it works, with the More panel, the full keyboard and the all-chords grid: [Play in the user guide](docs/user-guide.md#play).
The features that appear one at a time: [Play on a new device](docs/user-guide.md#play-on-a-new-device).

### Find a song

103 free songs, grouped by genre, with a shelf of classical pieces whose tune a later song used, and a box for any chord
sheet you already have. Paste it and Alight lights the keys for it.

![Find a song: the free song library on the left and the chord-sheet paste box on the right](docs/img/find.jpg)

More: [Find a song](docs/user-guide.md#find-a-song) and [Paste a chord sheet](docs/user-guide.md#paste-a-chord-sheet).

### Lessons

A piano course for beginners of any age, from finding a C to playing a whole song with both hands. Most lessons play you a
tune, wait while you find the keys, then have you play it with the beat and with no light. Alight checks a MIDI keyboard,
or single notes on an ordinary piano through the microphone. There are 24 lessons.

![Lessons: the next lesson with its tune at the top, and the course listed by stage under it](docs/img/lessons.jpg)

More: [Lessons in the user guide](docs/user-guide.md#lessons).

### Theory

Five short pages with pictures: the keyboard, the staff, notes and rhythm, chords and finger numbers. Many pictures
play when you press a key. A book icon in Play opens them, and a link in each lesson opens the section that fits.

![Theory: a guide page with its title, the buttons for its sections and the first picture](docs/img/theory.jpg)

More: [Theory in the user guide](docs/user-guide.md#theory).

### Real pianos

Play a connected MIDI keyboard, or an ordinary piano with the microphone on, and Alight marks each key right or wrong
as you play. MIDI keyboards of 25 to 88 keys work: a small one matches notes by name in any octave.

More: [Playing a real piano](docs/user-guide.md#playing-a-real-piano).

## Run it

You need [Node.js](https://nodejs.org) 22.18 or newer.

```
git clone https://github.com/m4cd4r4/alight
cd alight
npm install
npm run dev
```

Then open the address Vite prints, usually `http://localhost:5173`. The first start downloads the piano sounds
(about 60 MB) into `public/samples/`. With no network it starts without sound, and `npm run fetch:samples` fetches
them later.

That gives you the free library, the paste box, Play, Theory and Lessons. To add chord recognition for any song, with
title search, YouTube search and audio upload, run `npm run alight` instead. It needs yt-dlp, FFmpeg and a one-time
Python setup; the steps are in [the developer guide](docs/developer-guide.md#chords-for-any-song).

Everything runs on your machine. There is no account and no password screen unless you build one in.

## The hosted build

A build made with `VITE_PUBLIC_ONLY=1` is the hosted version. It shows the free song library, the paste box, Play,
Theory and Lessons. It leaves out title search, YouTube search and import, audio upload, shared links and the version picker, and
it shows no password screen. See [the developer guide](docs/developer-guide.md#the-hosted-build).

### What alightpiano.com counts

The hosted site counts visits, without cookies. It records which section was opened (such as Songs or Theory, never which
song or lesson), the site you came from, and your browser, device type, screen size, language and approximate location,
such as the country. Browsers that send Do Not Track are not counted. A copy you run yourself counts nothing.

## Saved in your browser

Lesson progress, the song you played last, your recent searches, your Play settings and which Play features you have
been shown are saved in the browser on that device. None of it is sent to a server. The full list of what is saved:
[Saved in your browser](docs/user-guide.md#saved-in-your-browser).

## Contributing and security

[CONTRIBUTING.md](CONTRIBUTING.md) says how to set up, test and send a change. To report a security problem, see
[SECURITY.md](SECURITY.md). Credits for the song library, the piano sounds, the chord model and the fonts:
[THIRD-PARTY.md](THIRD-PARTY.md).

## Licence

Alight is free software under the GNU Affero General Public Licence, version 3 (the `LICENSE` file). You may use, copy and change
it. If you run a changed version as a service for other people, you must offer them its source. The chord model, the
piano sounds and the fonts keep their own licences: see [THIRD-PARTY.md](THIRD-PARTY.md). What changed in each release:
[CHANGELOG.md](CHANGELOG.md).
