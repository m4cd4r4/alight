# Security policy

## Report a problem

Please report a security problem through GitHub's private vulnerability reporting, not in a public issue or pull request.

1. Open [the Security tab of the repository](https://github.com/m4cd4r4/alight/security).
2. Choose **Report a vulnerability**.
3. Say what you found, the steps to reproduce it, which version or commit you used, and what an attacker could do with it.

Only you and the maintainers can see the report. We will reply there, work with you on a fix, and credit you in the release
notes if you wish.

## What is covered

The latest release is supported, and the `main` branch. Anything that lets someone else do harm is in scope, including:

- The password gate and the `api/` functions: a way around `api/gate-verify.ts`, or around the `x-alight-gate` check on
  `api/analyze.ts` and `api/youtube-search.ts`.
- The local helper (`scripts/local-helper.mjs`): a way for a web page on another origin, or another machine, to reach it,
  to run a command, or to read a file.
- The hosted chord server in `deploy/chordmini/`: a way to reach the download route without the token.
- A key, token or password that has been committed or built into the public bundle.
- A script that runs in a visitor's browser from song data, a pasted chord sheet or a lookup result.

## What to expect

- Keep the details to yourself until a fix is out, so people can update first.
- Do not test against a deployment you do not run, and do not read or change data that is not yours.

## For people who run Alight

- Set `ALIGHT_PASSWORD` to a long, random password if you build with `VITE_ALIGHT_GATE=1`. The gate limits wrong guesses, but a
  long password is what stops guessing.
- Keep keys in environment variables. Never put a password in a variable that starts with `VITE_`, because Vite copies those
  into the public JavaScript.
- Keep the chord server on localhost behind the bearer-token check in `deploy/chordmini/nginx-chordmini.conf`. Its download
  route has no sign-in of its own.
- The local helper listens on `127.0.0.1` only. Leave it that way.
