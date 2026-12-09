// Server-side check for the app's front-door gate. The browser POSTs a
// candidate password; this compares it to ALIGHT_PASSWORD (set in Vercel,
// never sent to the client) and reports ok/not-ok. Replaces bundling the
// password into the client via VITE_ALIGHT_PASSWORD, which baked the real
// secret into the public JS bundle for anyone to read via devtools.
//
//   POST /api/gate-verify   { "password": "..." }   -> { ok: boolean }

import type { VercelRequest, VercelResponse } from "@vercel/node";
import { GATE_FAIL_MAX, GATE_FAIL_WINDOW_MS, gateConfigured, gateMatches } from "./_lib/gate.js";
import { clientIp, createLimiter } from "./_lib/rate.js";

export const config = { maxDuration: 5 };

// Every attempt counts here, right or wrong: this endpoint exists to check passwords.
const attempts = createLimiter(GATE_FAIL_MAX, GATE_FAIL_WINDOW_MS);

export default function handler(req: VercelRequest, res: VercelResponse): void {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false });
    return;
  }
  const ip = clientIp(req);
  if (attempts.limited(ip)) {
    res.status(429).json({ ok: false });
    return;
  }
  attempts.hit(ip);
  res.setHeader("Cache-Control", "no-store");
  // Fail closed: an unconfigured deployment has no password, so nothing opens it.
  if (!gateConfigured()) {
    res.status(503).json({ ok: false });
    return;
  }
  const body = (req.body ?? {}) as { password?: string };
  const candidate = typeof body.password === "string" ? body.password : "";
  res.status(200).json({ ok: gateMatches(candidate) });
}
