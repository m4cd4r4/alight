// The admin gate screen. Blocks the app until the password is entered, then
// remembers the unlock per browser. The keyboards stay private; lyrics never
// load for a passer-by.

import { type FormEvent, useState } from "react";
import { setGate, verifyGate } from "../gate.ts";
import { BrandMark } from "./BrandMark.tsx";

export function Gate({ onUnlock }: { onUnlock: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);
  const [checking, setChecking] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setChecking(true);
    const ok = await verifyGate(password);
    setChecking(false);
    if (ok) {
      setGate(password);
      onUnlock();
    } else {
      setError(true);
    }
  }

  return (
    <div className="gate-root" data-theme="dark">
      <div className="gate-page">
        <main className="gate-stage">
          <span className="wordmark" aria-label="Alight">
            <BrandMark className="wordmark-mark" />
            <span className="wordmark-name">Alight</span>
          </span>
          <div className="gate-intro">
            <p className="gate-tagline">See the chords for any song, light up the keys, and play along.</p>
            <p className="gate-note">Alight is invite-only while it's in preview - enter your access word to come in.</p>
          </div>
          <form className="gate-form" onSubmit={submit}>
            <input
              type="password"
              autoFocus
              placeholder="Password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError(false);
              }}
              aria-label="Password"
              aria-invalid={error}
              disabled={checking}
            />
            <button type="submit" className="btn-primary" disabled={password.length === 0 || checking}>
              {checking ? "Checking..." : "Enter"}
            </button>
          </form>
          {error ? <div className="gate-error">That password is not right.</div> : null}
        </main>
      </div>
    </div>
  );
}
