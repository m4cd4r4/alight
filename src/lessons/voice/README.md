# Lesson voice clips

Recorded instructions for the Lessons. Each clip is an `.mp3` in this folder.

```
npm run voice:manifest
```

writes `manifest.csv` here, one row per line: the file name the clip must have, the words to record, the line id, and whether a clip is already here.

- A file name is `<line id>.<hash of the words>.mp3`. When a line's words change, its file name changes, and the old clip stops playing until the line is recorded again. The manifest lists clips that no longer match a line.
- Clips play through the lesson's sound, one line at a time. A line with no clip shows as text only.
- The "Read to me / I'll read" switch stays hidden until every line has its clip.
- While a clip plays, the microphone ignores what it hears.
