# Contributing to Alight

Thank you for helping. Bug reports, fixes, new public-domain songs and clearer docs are all welcome.

## Report a bug or suggest a change

Open an issue at [github.com/m4cd4r4/alight/issues](https://github.com/m4cd4r4/alight/issues). Say what you did, what you
expected and what happened, and name your browser and operating system. For a wrong chord, name the song and the chord
number. To report a security problem, do not open an issue: see [SECURITY.md](SECURITY.md).

## Set up

You need Node.js 22.18 or newer.

```
git clone https://github.com/m4cd4r4/alight
cd alight
npm install
npm run dev
```

The first start downloads the piano sounds. [The developer guide](docs/developer-guide.md) covers the rest: the local
helper, the environment variables, the hosted build and the layout of the repository.

## Before you send a change

1. Make a branch from the latest `main`.
2. Keep the change to one thing. A fix and an unrelated tidy-up belong in two pull requests.
3. Run the checks and fix what they report:

   ```
   npm test
   npm run build
   npm run typecheck:api
   ```

   If you changed anything the hosted build uses, also run `npm run check:public-bundle`.
4. Add or update a test for new behaviour. The tests use Node's built-in runner (`node --test`), and a new test file must
   be added to the `test` script in `package.json`.
5. Look at any screen you changed, on a wide window and at phone width, before you ask for a review.
6. Open the pull request and say what changed and how you checked it.

## Adding a song to the library

The library holds public-domain songs only, and each one needs a recorded source.

- Add the chords to `src/data/pd-library.ts` and give the song a genre in `src/data/genres.ts`.
- Add a record for it to `src/data/library-sources.ts`: the music and its author, the words, the first publication, why it
  is public domain and a link to the evidence.
- Put lyrics in `src/data/pd-lyrics.ts` only when a public-domain printing of that text, or a close match, exists, and its
  author died before 1955 (Australia) or it was published before 1930 (United States). Otherwise the song is chords only.
  The tests fail a song that has lyrics but no source.
- Run `npm run library:sources` to rewrite `docs/library/SOURCES.md`, and commit it with the change.
- Do not add recordings, sheet music or melody notation taken from a copyrighted work.

## Code style

- TypeScript and React function components, in the style of the files around yours.
- Every string a player reads is plain, short and in sentence case. Australian or British spelling is used in the docs.
- Keep new features that need the local helper, the chord service or a Google API behind a switch in `src/features.ts`, so
  the hosted build leaves them out.
- Never commit a key, a token or a password. Put them in environment variables, and never in a `VITE_` variable, because Vite
  copies those into the public bundle.

## Licence

Alight is under the AGPL-3.0 (the `LICENSE` file). By sending a change you agree that it is released under the same licence.
