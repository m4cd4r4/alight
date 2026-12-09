// Proportions with 95% Wilson score intervals, and the markdown helpers the
// beginner evaluation prints.

export function wilson(k: number, n: number, z = 1.96): [number, number] {
  if (n === 0) return [0, 0];
  const p = k / n;
  const z2 = z * z;
  const den = 1 + z2 / n;
  const centre = (p + z2 / (2 * n)) / den;
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / den;
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}

/** "95.5% (1234/1292, CI 94.3-96.5)" */
export function prop(k: number, n: number): string {
  if (n === 0) return "-";
  const [lo, hi] = wilson(k, n);
  return `${((100 * k) / n).toFixed(1)}% (${k}/${n}, CI ${(100 * lo).toFixed(1)}-${(100 * hi).toFixed(1)})`;
}

/** Frame-level rate, no interval (frames within a trial are not independent). */
export function rate(k: number, n: number): string {
  return n === 0 ? "-" : `${((100 * k) / n).toFixed(1)}% (${k}/${n} frames)`;
}

export function quantile(xs: number[], q: number): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const i = Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))));
  return s[i];
}

export const ms = (s: number | null) => (s == null ? "-" : `${Math.round(s * 1000)}`);

export function table(head: string[], rows: string[][]): string {
  const out = [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`];
  for (const r of rows) out.push(`| ${r.join(" | ")} |`);
  return out.join("\n");
}
