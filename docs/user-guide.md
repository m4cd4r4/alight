# Alight user guide

Alight shows the chords of a song one at a time and lights up the piano keys for each hand. This guide is for everyone,
including parents and beginners. It goes through every screen and says what each control does. You do not need to read
music, and you do not need a piano: you can play the keys on the screen.

Back to [the Alight README](../README.md).

## Contents

- [Two ways to run Alight](#two-ways-to-run-alight)
- [Home](#home)
- [Free play](#free-play)
- [Find a song](#find-a-song)
- [Paste a chord sheet](#paste-a-chord-sheet)
- [Bring a song from YouTube or a file](#bring-a-song-from-youtube-or-a-file)
- [Theory](#theory)
- [Play](#play)
- [Play on a new device](#play-on-a-new-device)
- [Reading the keyboards](#reading-the-keyboards)
- [The More panel](#the-more-panel)
- [All chords and the full keyboard](#all-chords-and-the-full-keyboard)
- [Note-sequence songs](#note-sequence-songs)
- [Playing a real piano](#playing-a-real-piano)
- [Lessons](#lessons)
- [Keys and shortcuts](#keys-and-shortcuts)
- [Saved in your browser](#saved-in-your-browser)
- [If something does not work](#if-something-does-not-work)

## Two ways to run Alight

- **The full app**, which you run on your own computer with `npm run alight` (see
  [the developer guide](developer-guide.md#chords-for-any-song)). It has everything in this guide, including
  chords for any song from its title, a YouTube link or an audio file.
- **The hosted build**, made with `VITE_PUBLIC_ONLY=1`. It has the free song library, the chord-sheet paste box, Play,
  Free play, Theory and Lessons. It has no title search, no YouTube search or import, no audio upload and no password screen.

Where a part of this guide is only in the full app, it says so. Running `npm run dev` shows those screens, but they
need the full app behind them to work (see [If something does not work](#if-something-does-not-work)).

## Home

Home is the front door. It has a row of glass piano keys, and under it four doors: **Lessons**, **Theory**, **Songs** and **Free play**.

![Home: the glass piano keys, the Resume button and the four doors](img/home.jpg)

From the top:

- **The top bar** has the Alight name.
- **The glass keys** sit under the headline **Light up the keys** and the line "Plug in a MIDI keyboard and play, or tap the keys. Then
  pick a door." They are frosted glass, teal on the left and amber on the right. Press a key with the mouse or a finger, or use
  the computer keyboard: the bottom row of letters (Z, X, C and on) plays the lower octave and the top row (Q, W, E and on)
  plays the octave above. A MIDI keyboard plays them too: press **Connect keyboard** under the headline (it shows in browsers that support MIDI),
  and allow MIDI when the browser asks. When it connects, the line fades and the keys tip towards you. A wide
  screen shows two octaves (C3 to C5) and a phone shows one (C4 to C5). A note past either end of the keys on screen
  sounds at its real pitch and lights the same note in the nearest octave shown. If the browser cannot draw the 3D keys, pictures of the same keys
  take their place and play the same way.
- **The four doors** are big cards, each with a drawing and a short name. **Lessons** opens [the course](#lessons).
  **Theory** opens [the Theory guide](#theory). **Songs** opens [the song picker](#the-song-picker). **Free play** opens
  [Free play](#free-play).
- **Resume** takes the headline's place once you have started something. Under the word is where it goes: the lesson, Theory
  section or song you used last, for example "Lesson 3: Au Clair de la Lune". A finished lesson takes you to the next one.
- **The ring round a door's arrow** fills as you go, with a short count under the name. **Lessons** counts the lessons you have
  finished and the parts of one you are in. **Theory** counts the sections you have read: a section counts once its text has been
  on screen for a few seconds. **Songs** shows how far you got in the song you played last. **Free play** has no ring.
- **The Source code link** sits at the foot of Home and opens Alight's public repository on GitHub in a new tab.

On a phone the doors stack as rows, each with its drawing on the left.

![Home on a phone: the glass keys, the Connect keyboard button and the doors stacked under them](img/home-phone.jpg)

### The song picker

The **Songs** door opens the song picker. On a phone, a bar along the bottom has **Home**, **Songs**, **Bring a song** and
**Lessons**. It stays on the screens that follow.

From the top:

- **The top bar** has the Alight name, which takes you back to the four doors, and a **Lessons** link.
- **Find chords for any song** (full app). Type a song and artist, for example `Let It Be Beatles`, and press **Find
  chords**. Alight finds the song, listens to it on your computer and opens Play with the chords it heard. It takes
  roughly 15 to 60 seconds, and a song you have looked up before comes back at once. The last few searches show as
  **Recent** buttons: press one to search again.
- **Bring a song** is a small link under the search. It opens [Find a song](#find-a-song).
- **Continue** shows the song you played last and how far you got, for example "Chord 5 of 9". Press the card to carry on
  from that chord.
- **Lessons** shows the lesson you are up to, for example "Lesson 3 of 24", and its name. Press it to open it.
- **Your songs** is a row of the songs you looked up, brought in or pasted before, newest first. It shows four;
  Alight remembers eight.
- **The song shelves**: **Tunes you already know**, **Just for kids**, **Popular in games & film**, then the rest of the
  library by genre. Each card shows the title, the artist and the key. Press a card to open it in Play. A shelf with more
  than eight songs has **See all**, which becomes **Show fewer** once open.
- **Tunes you already know** holds classical pieces whose tune a later song used. Each card has a small line under it,
  `You may know it from: <song> by <artist>`. The piece is the classical one only. Each piece also stays in its own genre.

In the hosted build the search is replaced by a heading, **Pick a song and play it**, and a link,
**Find a song, or paste a chord sheet**.

## Free play

Free play is a screen with no song. Play any notes and Alight shows them three ways at once: the keys light up, the notes
appear on a staff, and the chord gets a name. Open it from the **Free play** door on Home.

From the top:

- **The Alight logo** goes Home. It hides while you play, here and in Theory and Lessons, and comes back when you move the
  mouse, touch the screen away from the keys or press Tab.
- **The heading** says Free play. Under it a line says "Play any notes. They light up, show on the staff, and get a name."
- **The name** shows above the staff once you play: a chord such as **C**, **Am7** or **C/E**, with a plain line under it,
  such as "C major". Two notes show as a pair with their interval, one note shows as "One note", and a cluster of notes
  with no chord name shows the note names and says "These notes have no chord name."
- **The staff** is a grand staff. The notes you hold sit on it as open heads, with sharps or flats written the way the chord
  name spells them. A note a second apart from its neighbour sits a little to the side so the heads do not overlap.
- **The keys** light in the hand colours, teal on the left and amber on the right, and each lit key shows its note name. A wide
  screen shows C2 to C7 and a phone shows C3 to C5. A note outside the drawn keys still shows on the staff and in the name.

Ways to play:

- **A MIDI keyboard.** Press **Connect keyboard** (it shows in browsers that support MIDI), allow MIDI when the browser asks,
  and the line changes to "Keyboard connected. Play!". If the browser has already given permission, it connects on its own.
  If there is no keyboard, the screen says "No keyboard found. Plug one in and try again." If MIDI is blocked, it says
  "MIDI was blocked. Allow it in the site settings."
- **The on-screen keys.** Press a key with the mouse or a finger. It stays down until you let go.
- **The computer keys.** They play C3 to C5, the same notes as Home's glass keys on a wide screen: the bottom row of letters
  (Z, X, C and on) plays the lower octave and the top row (Q, W, E and on) plays the octave above.

**Sustain**, under the keys, sets how long a note goes on after you let go:

- **Like a piano** (the default): the note stops when you let go of the key. A sustain pedal on a MIDI keyboard holds the
  notes until it comes up. A quick click or tap still sounds for a moment.
- **Short**: the note goes on a little after you let go. The pedal holds it here too.
- **Long**: every note rings until it dies away.

It is one setting for the keys you play everywhere in Alight: Home, Lessons, Theory, Songs and Free play. It does not change
what Alight plays by itself.

When you let go of the keys, the last chord stays on screen, dimmed, with the words "Last played". Play again and it
clears and starts over. Lifting your fingers one at a time keeps the whole chord shown. Nothing in Free play is marked
right or wrong.

## Find a song

Press **Bring a song** (in the song picker, in the Play menu, or on the phone tab bar) to open this screen.

![Find a song: the free song library on the left and the chord-sheet paste box on the right](img/find.jpg)

- **Free songs to learn** is the built-in library. It starts with **Tunes you already know**, then goes by genre:
  Children's, Classical, Folk & traditional, Carols and Hymns & spirituals. Each row shows the title, the artist and the
  key; on a wide screen the list scrolls inside its box. Press a row to open the song in Play. The library has 103 songs, all public domain, free to play with no account.
  Where each one comes from: [the library sources](library/SOURCES.md).
- **Search YouTube** and **Play along with a recording** (full app) are described in
  [Bring a song from YouTube or a file](#bring-a-song-from-youtube-or-a-file).
- **Paste a chord sheet** is on the right, described next. On a phone it comes first.

## Paste a chord sheet

If you already have a chord sheet, paste it into the box.

![A chord sheet typed into the paste box, with the Use these chords button ready](img/paste.jpg)

1. Copy the chord sheet as plain text. Both common layouts work:
   - Chords on their own lines, for example `C  G  Am  F`, with the words on the lines between.
   - Chords in square brackets inside the words (ChordPro), for example `[C]Twinkle twinkle [F]little [C]star`.
2. Paste it into the box. The line under the box shows what Alight found, for example
   "Found 12 chords: C G/B Am F ...", and **Use these chords** turns yellow.
3. Press **Use these chords**. Alight opens Play with the song, called "Pasted song".

A chord line can also have bar lines (`| C | G |`), repeat signs (`|: C G :|`), a repeat count (`x2`), a label
(`Intro: C G`), dashes or commas between the chords, chords in round brackets, lowercase chords, and the ♭ and ♯
signs. Section names in square brackets, such as `[Verse]` and `[Chorus]`, are skipped. A line with any word that is
not a chord counts as words, not chords.

If it finds no chords, the line under the box says so and shows the two layouts. Slash chords such as `G/B`, sevenths
and other extensions are understood. A pasted song has no link to share, and refreshing the page takes you back to Home.
It is added to **Your songs** in the song picker, where you can open it again.

## Bring a song from YouTube or a file

These are in the full app only. They need the local helper and the local chord model (see
[the developer guide](developer-guide.md#chords-for-any-song)). Alight listens to the audio on your computer to work out
the chords. It does not keep the recording, and it does not play it back to you.

- **Search YouTube** (on Find a song). Type a song and press **Search**. Press a result to preview it in a small
  player, then press **Get chords**. Analysing takes a minute or two. **Back to results** returns to the list.
- **Paste a YouTube link** and press **Play along**.
- **Or upload an audio file**, which opens your file chooser. The file must be about 3 MB or smaller.
- Songs found by title in the song picker can list other versions. If the top match was a cover or a live take, press
  **Not this version?** under the song title in Play, pick another, and the chords are worked out again.

The chords come back with their timing, so Play can follow the song by itself. Lyrics are not shown for songs brought in
from YouTube. A song you looked up is added to **Your songs** in the song picker.

## Theory

Theory is a short picture guide to reading and playing music. It has five pages. Open it from the **Theory** door on
Home, from the book icon in Play, or from the link in a lesson's Theory panel.

![Theory: a guide page with its title and a picture card for each section](img/theory.jpg)

The Theory screen lists the five pages as cards, each with a title and one line:

| Page | What it says |
|---|---|
| The keyboard | Find any note on the keys. |
| The staff | Read notes on five lines. |
| Notes and rhythm | Feel the beat. Play long notes and short notes. |
| Chords | Play notes together. |
| Finger numbers | Know which finger plays which key. |

Press a card to open its page. A page has:

- **The title and one line**, then a picture card for each section. Press one to jump to that section.
- **The sections**, one after another. Each has a heading, a picture, a few short sentences and often a **Try it** line.
  Three dots at the end of a section open a little more about it. Press them again to close it.
- **The pictures** are playable where they show keys. Press a key to hear it, or use the computer keys or a
  connected MIDI keyboard. The computer keys are the same as on Home. They play the keyboard you pressed last, or the first
  one in view. **Connect keyboard** is in the top bar on a wide screen until a MIDI keyboard is connected.
- **Listen**, or a button with a tune's name, plays a picture on the Notes and rhythm page. Press it again to stop.
- **Next:** and the title of the next page, at the foot of a page, goes to that page. The last
  page has **Go to Lessons**. **All pages** goes back to the list. It is also in the top bar.
- **Play it in** under a section names the lessons that use it. Press one to open it.

The book icon in Play sits beside the More button and opens the list of pages. A lesson has a
link at its foot that opens the section that goes with it, in a panel over the lesson.

## Play

Play is where you learn a song. Open any song and you land here. Most library songs play all their verses.

![Play: the chord, the four-bar staff, the lyric line and both hands lit on the keyboards](img/play.jpg)

From the top left:

- **The menu** (a column on a wide screen, the bottom tab bar on a phone) goes to Home, Songs, Bring a song and Lessons.
  Songs there is the song picker.
- **The Play pill** has a round **Play / Pause** button, a clock and the song name.
- **The song title and artist**, and at the right the **Theory** book icon, which opens [Theory](#theory), and the **More
  options** button (three dots), which opens [the More panel](#the-more-panel).
- **The chord**: its name in large letters, and where you are. A song with verses also names the part, such as `Verse 2
  of 4`, and counts inside it, for example `3 / 8`. A song with a chorus labels that too, such as `Chorus 1 of 3`. A song
  with one part shows only the count, for example `1 / 9`.
- **The staff** shows the music for the chord on a four-bar staff. See [The staff](#the-staff).
- **Next** names the next chord. For songs with timing, a bar and a countdown such as "in 3.0s" show when it arrives.
- **A capo note**, if the song has one.
- **Lyrics**: for songs with words, the current line is bright and the lines either side are faint.
- **Left hand and Right hand**: the two keyboards. See [Reading the keyboards](#reading-the-keyboards).
- **Smart chords**: a row of six buttons, the chords of the song's key (I, ii, iii, IV, V, vi). Press one to hear it and to
  see its notes and fingering. The song stays where it was; the keys go back to the song's chord when it moves on. The
  button for the chord now playing has a yellow outline.
- **The stepper**: your place in the whole song, for example `1 / 42`, and two round buttons for the **previous** and
  **next** chord. For songs with timing it also has **Start** (back to the first chord, quietly) and **Restart** (back to
  the first chord, and you hear it).

To see every chord of the song at once, switch on **All chords** in the More panel.

### The staff

The staff sits above the keys and shows four bars of music, as in printed music. Each bar holds one chord or more. The right hand is on
the top staff and the left hand on the bottom staff. A triangle marks the right hand and a square marks the left hand,
the same markers as on the keyboards.

- Each note takes its hand's colour and shows its finger number. **Fingering** in the More panel turns the numbers off.
- The note or chord to play now has an outline round it. Notes already played fade, and the bar you are on is washed.
- After bar four the page turns over to the next four bars.
- On a phone (a screen 600 pixels wide or less) the staff shows two bars on one line and turns over every two bars, so
  the keys stay on the first screen.
- A bar is a button: press it to jump to that chord.
- The triangle and the square are links: press one to open the Theory page The staff. The chord name over a bar is a link
  too: press it to open the Theory page Chords. Use the browser's Back button to return to the song at the chord you were on.
- With **Broken chords** on, a bar shows that chord's notes one after another, in the order they play. A note-sequence
  song shows one bar of its music at a time.

### Two ways to go through a song

- **By hand.** Press **Space** or the right arrow for the next chord, and the left arrow for the one before. A tap on a bar
  of the staff or a smart chord jumps to it. This is the way to learn a chord slowly. The first time you open Play, a
  small card repeats these keys; **Got it** closes it for good.
- **By itself.** Press **Play**. Songs with timing (analysed from a recording) follow the real song, with the lyrics in
  time. Every other song moves one chord per bar at the tempo shown in the More panel, 90 beats a minute to start with. A
  bar is three or four beats, as the song's own time signature says. Change the tempo with **Tap tempo**.

After the last chord a card says **You played it through**, with **Play again**, **Slower** (drops to 0.75x, then 0.5x,
then 0.25x, and is not shown once it is at 0.25x), **Try the simple voicing** or **Try the full voicing** (the next harder
one), and **Stay here**.

Press **Play** with Sound on and the piano sound is still loading, and Play waits for it. If it cannot load, a message says
so; turn **Sound** off in More to practise silently.

## Play on a new device

On a device that has never played a song in Alight, Play opens with only the basics, so a beginner meets the keys, the
staff and one button first. These are always there: the keys, the staff, **Play / Pause**, the song title, the book icon,
the **More options** button and the card at the end of a song. The More panel holds only its **Intro** row.

![Play on a new device: the keys, the staff and the Play button, with the rest still to come](img/play-reveal.jpg)

Each song you finish shows one more feature, in this order:

| Song finished | What appears |
|---|---|
| 1 | The chord name and position, **Next** and the capo note |
| 2 | The previous and next buttons, the position count, **Start** and **Restart** (songs with timing), the hint line and the first-time keys card |
| 3 | **Speed** in the More panel, and **Slower** on the end card |
| 4 | The smart chords |
| 5 | The lyrics under the staff |
| 6 | **Broken chords** in the More panel |
| 7 | **All chords** in the More panel, with its **Lyrics** switch |
| 8 | **Count-in**, **Metronome**, **Tap tempo** and **Loop** in the More panel |
| 9 | **Sound**, the instrument, **Volume**, **Sustain**, **MIDI** and **Mic** in the More panel |
| 10 | The rest of the More panel (**Voicing**, **Key**, **Keyboard**, **Fingering**, **Melody only**, **Share**), **Not this version?** (full app) and the harder voicing on the end card |

- A song counts as finished when you reach its last chord: press **Play** and let it run, or step to the last chord with
  Space, the arrow keys or the step buttons. It counts once. To count again, go back to the first chord.
- A new feature glows once for about two seconds. A control inside the More panel glows the **More options** button first,
  and glows the control itself the next time you open the panel.
- **Show everything** is a switch in the **Intro** row of the More panel. It shows every feature at once and keeps your
  place in the intro. It is always there, and reads on once every feature has appeared. Switching it off goes back to
  the intro.
- **Start the intro again** goes back to the basics. It also puts this song's speed, key, voicing and other settings back
  to their starting values. It is shown once anything beyond the basics is on screen.
- A control that is not shown yet has no effect. Sound stays on and the keyboard stays on **Hands**, whatever you saved.
- A device that already has a last-played or looked-up song saved shows everything from the start.
- A song with no tempo cannot move by itself, so it shows the step buttons, **Tap tempo**, **Count-in**, **Metronome** and
  **Loop** from the start.

## Reading the keyboards

Alight shows both hands, each on its own keyboard.

- **Blue with a square marker is the left hand.** It plays the bass note, low on the piano.
- **Orange with a triangle marker is the right hand.** It plays the chord, around the middle.
- A **lit key** is a key to press now. It shows its note name and a finger number: 1 is the thumb, 2 the pointer, 3 the
  middle finger, 4 the ring finger and 5 the little finger. **Fingering** in the More panel turns the numbers off.
- A **fainter key** is for the next chord, so your hand can get ready.
- When you press a key on a connected piano or keyboard, it rings **green** if it is right and **red** if it is wrong.
  See [Playing a real piano](#playing-a-real-piano).
- On a phone, each keyboard is wider than the screen and slides sideways. It moves to the lit keys by itself.

The keys are also buttons. When Sound is on, pressing one plays that note.

## The More panel

Press the three dots on Play to open the More panel. **Done** (with a cross), the Escape key or a tap outside closes it. The panel is
the same for every song, except where a row says it is not shown. On a [new device](#play-on-a-new-device) its rows appear
one at a time.

![The More panel: voicing, speed, key, keyboard, tempo, instrument and volume](img/play-more.jpg)

From the top:

- **Voicing** is how much of each chord you play. **Beginner** turns every chord into a plain major or minor triad, with no
  extra notes and no slash bass. **Simple** keeps the chord as written, including a slash bass note, and plays three
  notes in the right hand. **Full** plays every note of the chord, such as a seventh. Some songs fix their own voicing,
  and note-sequence songs have none, and then this row is not shown.
- **Speed** plays the song at 0.25x, 0.5x, 0.75x or 1x.
- **Key** moves the whole song up or down by a semitone, up to 11 either way, with the **-** and **+** buttons. The box
  between them shows the key. **Easy key** picks the key with the fewest black keys. This row is not shown for
  note-sequence songs.
- **Keyboard** is **Hands** (two small keyboards) or **Full** (one long one). While **Full** is chosen, or a MIDI keyboard
  is connected, a second picker shows the size of your own keyboard: 25 keys, 32 keys, 37 keys, 49 keys, 61 keys, 76 keys
  or 88 keys.
- **Tempo**: **Tap tempo** sets the speed from your taps (two or more taps, between 30 and 300 beats a minute), and the
  number beside it shows the current tempo, or "No tempo" if the song has none.
- **Sound** picks the instrument: Grand, E-Piano, Nylon guitar, Steel guitar, Strings, Organ or Marimba. The Grand
  piano is the default. The others load the first time you pick them. Your choice is used in songs; Home, Lessons, Theory and
  Free play always use the Grand. This row is shown only while Sound is on.
- **Volume** is a dial from 0 to 100. Drag it up or down, or focus it and use the arrow keys (hold Shift for bigger steps).
- **Sustain (your keys)** sets how long the notes you play go on: Like a piano, Short or Long. It is the same setting as in
  [Free play](#free-play). This row is shown only while Sound is on.
- **Loop** repeats part of the song. Go to the first chord and press **Set A**, go to the last and press **Set B**.
  **Clear** removes it. The looped bars are underlined on the staff and the looped chords are marked in the All chords grid.

![The lower half of the More panel: loop, the switches and Copy link](img/play-more-switches.jpg)

The switches, in the order they appear:

- **Sound** turns the piano sound on or off. It is also turned off for you while the microphone is on.
- **All chords** swaps the keyboards for a grid of every chord. See [All chords and the full keyboard](#all-chords-and-the-full-keyboard).
- **Lyrics** puts the words under each chord in the All chords grid. It appears only while All chords is on, for songs that
  have words. For songs brought in from YouTube it is greyed out, with a note that lyrics are not shown for them.
- **Count-in** plays one bar of clicks before the song starts: three or four, to match the song.
- **Metronome** clicks on the beat while the song plays. It needs a tempo.
- **Fingering** shows or hides the finger numbers, on the keys and on the staff.
- **Melody only** (note-sequence songs that have chords added under the tune) leaves out those left-hand chords, so only
  the tune plays and lights. See [Note-sequence songs](#note-sequence-songs).
- **Broken chords** plays each chord as single notes, one on each beat, instead of all together: three notes a chord in a
  song with three beats to the bar and four in a song with four. The notes are the notes of the chord. It is for songs
  that step through chords, such as the library songs with chords and a pasted sheet. It is not shown for note-sequence
  songs or songs that follow a recording. It switches off while a MIDI keyboard is connected or Mic is on, with a note saying so,
  because they check the whole chord. To use it with a keyboard plugged in, turn **MIDI** off. With it on, Space and the arrow keys step one note at a time, and the stepper still counts chords.
- **MIDI** and **Mic** are described in [Playing a real piano](#playing-a-real-piano).

Under the switches:

- **Share: Copy link** copies the address of a library song, or of a song shared by a YouTube link, so you can send it. A
  pasted song has no link.
- **Intro** has **Show everything** and **Start the intro again**. See [Play on a new device](#play-on-a-new-device).

## All chords and the full keyboard

**All chords** (a switch in the More panel) hides the big chord and shows every chord of the song as a grid of small
keyboards, with your place at the top right. Press a chord to jump to it. The first is tagged **Start** and the last
**End**. On a phone the grid is one column. With **Lyrics** on, each chord has its words under it.

![All chords with the words under each chord](img/play-lyrics.jpg)

![All chords on a phone: every chord of the song in one column](img/play-all-chords-phone.jpg)

On a phone the whole of Play stacks in one column, and the bottom bar takes you to Home, Songs, Bring a song and Lessons.
The staff shows two bars, and with **Lyrics** on the words sit under the keys, so the keys stay on the first screen.

![Play on a phone: the chord, the next chord, the two-bar staff and both hands' keys, with the bottom bar](img/play-phone.jpg)

**Keyboard: Full** in the More panel swaps the two hand keyboards for one long keyboard with both hands on it. It shows
the whole piano in context. Pick the number of keys to match your own keyboard: 25, 32, 37, 49, 61, 76 or 88. A keyboard
of 25, 32 or 37 keys shows only its own span, so a lit note that falls outside it moves by whole octaves to sit inside.

![Play with the full 61-key keyboard, both hands lit](img/play-full-keys.jpg)

## Note-sequence songs

Most songs light a chord at a time. A note-sequence song is written as single notes, one after another. Each step is one
note struck.

- **Twinkle Twinkle Little Star**, **Amazing Grace**, **Ode to Joy**, **Mary Had a Little Lamb**, **London Bridge Is
  Falling Down** and **Jingle Bells** play their real melodies: the tune in the right hand, with the chords in the left
  hand under it. A song with verses plays the tune once for each verse, with the words on its notes.
- **Jingle Bells (chords only)** has no tune: it is the chorus as one chord a bar, for both hands.
- Some classical pieces play their opening melody the same way, for example Fur Elise.
- The opening of the Moonlight Sonata is one too: each step is one note struck, with the bass note still ringing, shown
  fainter.

The chord name is the harmony of the notes. The Voicing and Key rows are not shown, and the tempo starts at the song's own.
Where the left-hand chords were added under a tune, **Melody only** in the More panel turns them off.

![A note-sequence song: the opening of the Moonlight Sonata, one struck note at a time](img/play-notes.jpg)

## Playing a real piano

Alight can mark the keys you play, in two ways. Both have a switch in the More panel. Only one works at a time.

- **MIDI** is for a keyboard connected by USB or Bluetooth, in a browser that supports Web MIDI. The first time,
  press the **MIDI** switch and allow access. After that, songs connect to your keyboard by themselves. The panel says if no device is found. Each key you play rings
  green if it is in the chord and red if it is not, and the panel counts them, for example "2/3 notes". With Sound on,
  Alight also plays your notes through the piano sound, and a sustain pedal works.
- **Mic** is for an ordinary piano or keyboard. Press the **Mic** switch and allow the microphone. Alight listens to the
  room for a second, then marks which notes of the chord it hears. It checks note names, not exact pitches. Alight's own sound and clicks are turned off while the mic listens, so it only hears you.

The microphone is analysed in memory, one moment at a time. Nothing is recorded, stored or sent anywhere. If the browser
blocks the microphone, allow it in the site settings and try again.

### Small keyboards

A keyboard with 49 keys or more reaches both hands' keys, so MIDI marks the exact key you press. A keyboard with 25, 32 or
37 keys cannot reach them all at once. Choose its size in the **Keyboard** row of the More panel, where the key picker
shows while MIDI is on. With a small keyboard, Alight matches notes by name, in any octave. A C played anywhere counts for
a lit C, and rings green.

**Lessons** ask for the exact key, so middle C and the C above it are different. Play the right letter in another octave
and the lesson says how far to move. If your keyboard has octave buttons, use them. Two things count in any octave: the
notes you find in lesson 1, and the left hand's low notes in lesson 11.

When a song plays a melody with left-hand chords added under it, MIDI and Mic mark the melody only. The added chords are
neither asked of you nor counted as extra notes.

## Lessons

Lessons is a piano course for beginners of any age. It starts with finding a C. By lesson 18 you play a
whole song, tune and chords, and the last six lessons add new chords and new places on the keys. Open it from the **Lessons** door on Home, the **Lessons** link, the menu or the tab bar.

![Lessons: the next lesson with its tune at the top, and the course listed by stage under it](img/lessons.jpg)

The lesson to play next is at the top, with **Start**, or **Carry on** when you left it part-way. When you scroll past it,
a bar at the foot of the screen keeps it in view. Under it is the whole course. You can open any lesson, in any order. From the day after you finish a lesson, **Play it from memory** offers its
tune again with no light.

| Lesson | What it teaches |
|---|---|
| 1. Find any C | The black keys show you where you are |
| 2. Hot Cross Buns | Three fingers on a steady beat |
| 3. Au Clair de la Lune | Long notes and short notes |
| 4. Lightly Row | Five fingers, C to G |
| 5. Mary Had a Little Lamb | Hear a phrase and play it back |
| 6. The staff | Two notes to know by sight, C and G |
| 7. Ode to Joy | Same, step or skip |
| 8. The C chord | Three keys pressed together |
| 9. London Bridge | From C to G and back |
| 10. Jingle Bells | A third chord, F |
| 11. Chord names | Play a song from its chord names |
| 12. Left-hand tune | Five fingers of the left hand |
| 13. Left-hand chords | C, F and G, lower down |
| 14. A tune over one note | The left hand holds, the right hand plays |
| 15. Change on beat 1 | A new chord at the start of a bar |
| 16. Three chords under a tune | C, F and G with the right hand on top |
| 17. Broken chords | A chord played one note at a time |
| 18. A whole song | Twinkle Twinkle, from chord names |
| 19. Dotted notes | A beat and a half, then a half |
| 20. A minor | A minor chord, one key away from C |
| 21. A black key in a chord | The E chord, with G♯ in it |
| 22. G position | The same tune from a new place |
| 23. Count in three | Three beats in every bar |
| 24. Your own tune | Make up a tune over four chords |

**Age of the learner** has two settings, **Under 8** and **8 and over**. The lessons are the same. Under 8 brings help
back after one miss (two for 8 and over), suggests a stop after 8 minutes (15 for 8 and over) and shows a line for the
person helping. In lessons 14 to 21 it also adds a few steps to **Find the keys**: one hand after the other, then one
hand held while the other plays.

### Inside a lesson

![A lesson part way through: a line that says which note to play now, the tune as coloured bars, and the next key lit on the keyboard](img/lesson.jpg)

A lesson has six parts, shown along the top. Press one to go to it. Leave at any point and you come back to the same bar.

The line marked **Now**, right above the keys, says what to do, and its button is the one to press next. Other choices are
under the keys. **Lesson 2 of 24** at the top opens the list of lessons with your place marked.

Most lessons follow this order:

- **Hear it** plays the tune.
- **Find the keys** and **At my pace** wait for each note. A wrong key does not stop you: the lesson says which key you
  played and what to look for. Later rounds show less light. After a miss or two in one place the light comes back.
- **With the beat** gives four clicks (six in lesson 23, which counts in threes), then you play along. It says how many notes landed on the beat, and offers the bar
  that slipped on its own. Choose **Slow**, **Steady** or **Quick**. You can always go on.
- **No light** asks for the notes with no keys lit.
- **Use it** is the tune with Alight playing the other part.

Lesson 1 ends with a tune of your own on the black keys, and lesson 24 with one on the white keys. Nothing in those parts
is judged. Some lessons end with a button to a song in Songs:

| Lesson | Song |
|---|---|
| 11 | Jingle Bells (chords only) |
| 16 | Jingle Bells |
| 18 | Twinkle Twinkle |
| 19 | London Bridge |
| 21 | Ode to Joy |
| 23 | Minuet in G |

Lesson 24 ends with a button to Free play.

In lessons 14 to 21 the left hand holds notes under the tune. A key to keep down stays tinted. If you let one go early while
the lesson waits for you, it says so and carries on. On a phone, turn it sideways for these lessons: the keys are wider
and the next bar shows.

The link under a lesson opens the [Theory](#theory) section that goes with it, in a panel over the lesson. The lesson waits.
Press **Close** or Escape to go back to the same bar.

### Your own piano in a lesson

- **A MIDI keyboard** connects by itself once you have allowed MIDI in the browser, or with **Connect keyboard**. You can
  run the whole lesson from the keys: the line above the keys says which key goes on, for example "Press E to go on".
- **The computer keys** work too. The line under the lesson says which ones to use. In Lessons, **A** plays the B below low C.
- **A piano with no cable, lessons 1 to 7, 12 and 22 to 24:** press **Listen to my piano** and allow the microphone. Stay quiet for a
  second while it listens to the room. It hears the name of a note, not which octave. If it misses a note, play the note
  again. With the beat, only the count-in clicks sound. Where Alight plays along, it does not check you. In lesson 12
  it checks your notes at your own pace, and not with the beat.
- **A piano with no cable, every other lesson:** the microphone cannot check chords, so you check your own playing. Press
  **My piano has no cable**, then **I played it** after each bar. The lessons above offer this too if the
  microphone is blocked.

At the end, a lesson played on the beat says what you can now do. The Lessons page shows it beside the lesson, with the
number of days you have played this month.

## Keys and shortcuts

| Key or action | What it does |
|---|---|
| **Space** or **right arrow** (Play) | The next chord |
| **Left arrow** (Play) | The chord before |
| **Enter** on a bar of the staff | Jumps to that chord |
| **Escape** (More panel, and the panels in a lesson) | Closes the panel |
| **Tab** | Moves between the controls; the More panel keeps focus inside it |
| **Enter** or **Space** on a smart chord | Plays that chord |
| **Arrow keys, Home, End** on the Volume dial | Changes the volume |
| Letter keys on Home and in Theory | Play the piano keys on the screen: the bottom row (Z, X, C and on) is the lower octave and the top row (Q, W, E and on) the octave above |
| Press a key on the screen | Plays that note, and in Lessons counts as your answer |

The keys do not step the song while you are typing in a box or when a button has focus.

## Saved in your browser

Alight keeps a few small things in your browser, on that device. There is no account and nothing is sent to a server for
them.

- For Lessons: where you are in each lesson, which ones you finished, the days you played and the age setting.
- For Theory: the sections you have read and the one you read last.
- The song you played last, when, and the chord you reached (for Resume and the Continue card), the songs you looked up, brought in or
  pasted (Your songs) and your last five searches. Only titles, artists and chords are kept, never audio, lyrics or video
  links.
- Play settings: Sound on or off, the instrument, the sustain, the metronome, Broken chords on or off, Melody only on or off, the
  keyboard layout and key count, and the MIDI input you used last. Whether you have closed the first-time keys card.
- Which Play features this device has been shown, and whether Show everything is on (see
  [Play on a new device](#play-on-a-new-device)).
- In a copy that has a password screen, the password you typed, so it does not ask again on that device.

The site at alightpiano.com also counts visits, without cookies: see
[What alightpiano.com counts](../README.md#what-alightpianocom-counts).

Clearing the site's data in the browser removes all of it. Each way of running Alight (the hosted build, `npm run dev`, `npm
run alight`) keeps its own, because the browser keeps data by address.

## If something does not work

- **No sound.** Press Play or any key once, because browsers start sound only after a click. Check that **Sound** is on in
  More. If a message says the piano sound could not load, check your connection (the first start downloads it), and press
  Play again.
- **The chords for a song title or a YouTube link do not appear.** These need the full app: start it with `npm run alight`
  and see [the developer guide](developer-guide.md#chords-for-any-song). The hosted build leaves them out.
- **A lookup says the helper is not running.** Stop the server and start Alight again with `npm run alight`.
- **YouTube refuses the download.** Upload the audio file instead.
- **MIDI does not appear.** Your browser may not support Web MIDI. Use the microphone, or play the keys on the screen.
- **A small keyboard marks the wrong keys.** Check the key count in the Keyboard row of the More panel matches your
  keyboard. On 25, 32 and 37 keys a note counts by its name, in any octave.
- **The More panel has few rows.** This device is still on the first steps of [Play on a new device](#play-on-a-new-device).
  Switch on **Show everything** in the Intro row.
- **The microphone is blocked.** Allow it in the browser's site settings, then press the switch again.
- **A pasted sheet finds no chords.** Put the chords on their own lines, apart from the words, for example `C  G  Am  F`.
