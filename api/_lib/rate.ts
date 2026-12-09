// Best-effort in-memory rate limits for the api/ functions, keyed by client IP.
// Each warm instance keeps its own counts, so this stops a single session
// hammering one instance; a distributed attacker can still reach cold ones.
// Limiting across instances would need a shared store.

import type { VercelRequest } from "@vercel/node";

/**
 * The caller's IP. Assumes Vercel, which overwrites x-forwarded-for so a
 * client cannot set it. Behind any other proxy a client can send its own
 * x-forwarded-for: take the IP from the hop you trust instead.
 */
export function clientIp(req: VercelRequest): string {
  const xff = String(req.headers["x-forwarded-for"] || "");
  return xff.split(",")[0].trim() || String(req.socket?.remoteAddress || "unknown");
}

export interface Limiter {
  /** True when this key already has `max` hits inside the window. Records nothing. */
  limited(key: string): boolean;
  /** Records one hit for this key. */
  hit(key: string): void;
}

export const MAX_KEYS = 5000;
const PRUNE_EVERY_MS = 1000;

export function createLimiter(max: number, windowMs: number, now: () => number = Date.now, maxKeys = MAX_KEYS): Limiter {
  const hits = new Map<string, number[]>();
  let lastPrune = -Infinity;

  function recent(key: string, t: number): number[] {
    return (hits.get(key) || []).filter((x) => t - x < windowMs);
  }

  // Keeps the map bounded on a long-lived instance: drop expired keys at most
  // once a second, then, if still over the cap, the oldest keys first.
  function prune(t: number): void {
    if (hits.size <= maxKeys) return;
    if (t - lastPrune >= PRUNE_EVERY_MS) {
      lastPrune = t;
      for (const [k, v] of hits) if (v.every((x) => t - x >= windowMs)) hits.delete(k);
    }
    for (const k of hits.keys()) {
      if (hits.size <= maxKeys) break;
      hits.delete(k);
    }
  }

  return {
    limited(key) {
      const t = now();
      const r = recent(key, t);
      if (r.length) hits.set(key, r);
      else hits.delete(key);
      return r.length >= max;
    },
    hit(key) {
      const t = now();
      const r = recent(key, t);
      r.push(t);
      hits.set(key, r);
      prune(t);
    },
  };
}
