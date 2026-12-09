// Shared front-door gate check for the api/ functions. Fail-closed: if
// ALIGHT_PASSWORD is not configured on the deployment, nothing verifies -
// there is deliberately no baked-in default (a committed fallback password
// is public the moment the repo is).

import { createHash, timingSafeEqual } from "node:crypto";
import type { VercelRequest } from "@vercel/node";
import { clientIp, createLimiter } from "./rate.js";

/** True when the deployment has a gate password configured at all. */
export function gateConfigured(): boolean {
  return (process.env.ALIGHT_PASSWORD || "").trim().length > 0;
}

const digest = (s: string): Uint8Array => new Uint8Array(createHash("sha256").update(s, "utf8").digest());

/**
 * Constant-time comparison of a candidate against the configured password.
 * Both sides are hashed first, so the comparison takes the same time whatever
 * the candidate's length and the password's length is not revealed.
 */
export function gateMatches(candidate: string): boolean {
  const secret = process.env.ALIGHT_PASSWORD || "";
  if (!secret.trim() || !candidate) return false;
  return timingSafeEqual(digest(candidate), digest(secret));
}

/** Gate check for the x-alight-gate request header. */
export function headerGateOk(header: string | string[] | undefined): boolean {
  return gateMatches(String(header || ""));
}

// Wrong x-alight-gate passwords allowed per IP before the endpoint stops
// checking the header at all. The same limit as /api/gate-verify, with a
// separate counter: each function and each warm instance counts on its own.
// The limiter slows guessing down; a long random password is what stops it.
export const GATE_FAIL_MAX = 20;
export const GATE_FAIL_WINDOW_MS = 600_000; // 10 minutes
const gateFailures = createLimiter(GATE_FAIL_MAX, GATE_FAIL_WINDOW_MS);

export interface GateRefusal {
  status: number;
  code: string;
  message: string;
}

/**
 * The gate for a gated endpoint: null when the request may proceed, otherwise
 * the refusal to send. Order matters: an unconfigured deployment refuses
 * everything; an IP over its wrong-password budget is refused before its header
 * is compared, so it cannot keep guessing; a wrong header counts against it.
 */
export function checkHeaderGate(req: VercelRequest): GateRefusal | null {
  if (!gateConfigured()) {
    return { status: 503, code: "not_configured", message: "This deployment has no gate password set." };
  }
  const ip = clientIp(req);
  if (gateFailures.limited(ip)) {
    return { status: 429, code: "rate_limited", message: "Too many wrong passwords. Try again in a few minutes." };
  }
  if (!headerGateOk(req.headers["x-alight-gate"])) {
    gateFailures.hit(ip);
    return { status: 401, code: "locked", message: "This tool is locked." };
  }
  return null;
}
