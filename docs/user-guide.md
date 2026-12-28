# Alight user guide

Open [alightpiano.com](https://alightpiano.com) and pick a song. Alight lights up the keys to press. You do not need to read music, or own a piano.

![The lit keys: blue for the left hand, orange for the right, each with its note name and finger number. A faint key belongs to the next chord. With MIDI or the mic on, a green ring is a right key and a red ring a wrong one.](img/guide-keys.svg)

## Contents

- [Home](#home)
- [Play](#play)
- [The More panel](#the-more-panel)
- [Find a song](#find-a-song)
- [Lessons](#lessons)
- [Playing a real piano](#playing-a-real-piano)
- [Free play](#free-play)
- [Theory](#theory)
- [If something does not work](#if-something-does-not-work)
- [Saved in your browser](#saved-in-your-browser)

## Home

![Home: the glass piano keys, the Resume button and the four doors](img/home.jpg)

New to piano? Start with **Lessons**. The glass keys play too: click them, tap them, or use your computer keyboard.

![The computer keys on two octaves of piano. Left octave: Z X C V B N M on the white keys and S D G H J on the black. Right octave: Q W E R T Y U I on the white keys and 2 3 5 6 7 on the black.](img/guide-computer-keys.svg)

## Play

![Play: the chord, the four-bar staff, the lyric line and both hands lit on the keyboards](img/play.jpg)

| To | Press |
|---|---|
| Let the song run | The yellow **Play** button |
| Go one chord at a time | **Space** or **→**, and **←** to go back |
| Jump to a chord | Its bar on the staff |
| Change anything else | **⋯** |

The small numbers are fingers.

![Finger numbers on both hands: 1 is the thumb, 2 the pointer, 3 the middle finger, 4 the ring finger, 5 the little finger](img/guide-fingers.svg)

### Play on a new device

Play starts with only the keys, the staff and one button. Each song you finish adds something.

![What each finished song adds: 1 chord name, 2 step buttons, 3 speed, 4 smart chords, 5 lyrics, 6 broken chords, 7 all chords, 8 metronome and loop, 9 sound, MIDI and mic, 10 everything else](img/guide-unlock.svg)

Want it all now? **⋯** then **Show everything**.

## The More panel

**⋯** on the Play screen opens it.

![Voicing for the chord G7/B: Beginner plays a plain G chord, Simple keeps the B in the bass, Full adds the seventh. Broken chords plays one note at a time. Loop repeats the chords from Set A to Set B. Easy key moves the song so fewer chords start on a black key. Sustain sets how long your notes ring: like a piano, short or long.](img/guide-more.svg)

**All chords** shows the whole song at once. Press a chord to jump to it.

![All chords with the words under each chord](img/play-lyrics.jpg)

**Keyboard: Full** puts both hands on one keyboard, from 25 to 88 keys.

![Play with the full 61-key keyboard, both hands lit](img/play-full-keys.jpg)

Some songs, such as Ode to Joy and Fur Elise, play their real tune note by note. They have no **Voicing** or **Key**.

## Find a song

The **Songs** door has 103 free songs. For your own, press **Bring a song** (on alightpiano.com, **Find a song, or paste a chord sheet**).

### Paste a chord sheet

![Two chord sheet layouts, chords above the words or in square brackets inside them, become lit keys for C and F](img/guide-paste.svg)

Paste it, then press **Use these chords**.

### Any song, from its title, YouTube or a file

This needs [the full app](developer-guide.md#chords-for-any-song) on your own computer. alightpiano.com does not have it.

Type a title, paste a YouTube link, or upload a recording (up to about 3 MB). Wrong version? Press **Not this version?** under the title.

## Lessons

24 lessons, from finding a C to making up your own tune. Do them in any order.

![Lessons: the next lesson with its tune at the top, and the course listed by stage under it](img/lessons.jpg)

Every lesson has six parts, in this order. Some have their own names.

![The six parts: 1 Hear it, just listen. 2 Find the keys, follow the light. 3 At my pace, Alight waits. 4 With the beat, four clicks then play. 5 No light, no keys lit. 6 Use it, Alight plays along.](img/guide-lesson.svg)

**Under 8** brings help sooner and suggests a break after 8 minutes, not 15.

## Playing a real piano

![Two ways to connect: MIDI, for a keyboard on USB or Bluetooth, and Mic, for any piano in the room](img/guide-piano.svg)

| | MIDI | Mic |
|---|---|---|
| **Songs** | **⋯** then **MIDI** | **⋯** then **Mic** |
| **Lessons** | **Connect keyboard** | **Listen to my piano** (lessons 1 to 7, 12 and 22 to 24) |

The mic cannot check chords in the other lessons. Press **My piano has no cable** and check yourself.

The mic records nothing and sends nothing.

**Small keyboard (25, 32 or 37 keys)?** For songs, set its size under **Keyboard** in **⋯**.

![On a small keyboard, any C counts in songs. In lessons the exact C counts.](img/guide-small-keyboard.svg)

## Free play

No song. Play anything, and Alight shows the notes on a staff and names the chord.

## Theory

Five short picture pages. Press the keys in the pictures to hear them. The book icon in Play opens them too.

![Theory: a guide page with its title and a picture card for each section](img/theory.jpg)

## If something does not work

| Problem | Try |
|---|---|
| No sound | Press any key once, then check **Sound** is on in **⋯** |
| **⋯** is nearly empty | Turn on **Show everything** |
| No **MIDI** or **Mic** in **⋯** | Turn on **Show everything** |
| MIDI finds no keyboard | Plug it in again, or use another browser (not all support MIDI), or the mic |
| MIDI or mic blocked | Allow it in the browser's site settings |
| Small keyboard marks the wrong keys | Set its size under **Keyboard** in **⋯** |
| No chords in a pasted sheet | Put the chords on their own lines |
| No title or YouTube search | It needs [the full app](developer-guide.md#chords-for-any-song) |
| "The local helper is not running" | Stop Alight and start it with `npm run alight` |
| YouTube refuses the download | Upload the audio file |

## Saved in your browser

There is no account, and none of this is sent to a server. Clearing the site's data removes it.

- **Lessons and Theory:** your place, what you finished or read, the days you played, the age setting.
- **Songs:** the last song and chord, when you played it, the songs you brought in (titles, artists and chords only), your last five searches.
- **Settings:** your Play settings, the MIDI keyboard used last, which Play features and tips you have been shown.
- **Password:** only in a copy that has a password screen.

alightpiano.com also counts visits, without cookies: [what it counts](../README.md#what-alightpianocom-counts).
