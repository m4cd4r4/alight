import { PUBLIC_ONLY } from "./config.ts";

// A simple front-door gate. Not Fort Knox - a deterrent so the deployed app
// (and the copyrighted synced lyrics it can fetch) is not openly usable by
// passers-by.
//
// The candidate password is verified server-side (api/gate-verify.ts)
// against ALIGHT_PASSWORD, which never reaches the browser. Do not reintroduce
// a client-bundled copy (e.g. a VITE_-prefixed env var) - Vite inlines those
// literally into the public JS bundle, which previously shipped the real
// password to anyone who opened devtools.
//
// Once verified, the password is remembered locally and sent as the
// x-alight-gate header on gated API calls (see api/analyze.ts), which
// re-check it server-side on every request - a stale or tampered local value
// is caught there, not trusted client-side.

const GATE_KEY = "alight:gate";

// The gate is opt-in. A deployment that wants one builds with VITE_ALIGHT_GATE=1 and sets
// ALIGHT_PASSWORD on the server. A fresh clone sets neither, so `npm run dev` opens
// straight to the app. These are non-secret on/off flags - never put a password in a
// VITE_ variable.
//
// Gate shown = VITE_ALIGHT_GATE is "1" and neither of these is "1":
//   VITE_ALIGHT_LOCAL  set only by scripts/alight.mjs (`npm run alight`): everything runs on
//                      this machine, so there is nothing to gate.
//   PUBLIC_ONLY        (config.ts, from VITE_PUBLIC_ONLY) the hosted public-only build has
//                      nothing gated to protect: the full-only features are not in the bundle.
// The flag only decides whether the browser asks for a password. The API routes do not
// look at it: they check ALIGHT_PASSWORD and the x-alight-gate header on every call.
//
// Optional chaining: node-run unit tests import this file where import.meta.env does not exist.
export interface GateFlags {
  gate?: string;
  local?: string;
  publicOnly?: boolean;
}

/** Whether a build with these flag values shows the password screen. */
export function gateRequired(flags: GateFlags): boolean {
  if (flags.local === "1" || flags.publicOnly === true) return false;
  return flags.gate === "1";
}

const GATE_REQUIRED = gateRequired({
  gate: import.meta.env?.VITE_ALIGHT_GATE,
  local: import.meta.env?.VITE_ALIGHT_LOCAL,
  publicOnly: PUBLIC_ONLY,
});

export function storedGate(): string {
  try {
    return localStorage.getItem(GATE_KEY) || "";
  } catch {
    return "";
  }
}

/** True when the app can open: this build has no gate, or a password was verified earlier.
 *  Presence, not correctness - the last verified password is trusted until a gated API
 *  call rejects it (see clearGate). */
export function isUnlocked(): boolean {
  return !GATE_REQUIRED || storedGate().length > 0;
}

export function setGate(password: string): void {
  try {
    localStorage.setItem(GATE_KEY, password);
  } catch {
    // private mode / storage disabled - unlock holds for the session only
  }
}

/** Forget a rejected/stale password so the gate re-prompts. */
export function clearGate(): void {
  try {
    localStorage.removeItem(GATE_KEY);
  } catch {
    /* nothing to clear */
  }
}

/** Verify a candidate password against the server. Never compares locally -
 *  the real password only ever exists server-side. */
export async function verifyGate(password: string): Promise<boolean> {
  try {
    const res = await fetch("/api/gate-verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { ok?: boolean };
    return data.ok === true;
  } catch {
    return false;
  }
}
