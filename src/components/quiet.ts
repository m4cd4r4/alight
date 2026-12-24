// When the logo steps aside: a note was played, and nothing has asked for it back since.
// React-free and DOM-free, so it runs under node --test. PageBrand.tsx listens to the page.

const subs = new Set<() => void>();

/** Someone played a note, on any input. */
export function notePlayed(): void {
  subs.forEach((cb) => cb());
}

export function onNotePlayed(cb: () => void): () => void {
  subs.add(cb);
  return () => void subs.delete(cb);
}

/** A mouse on a desk that is being played shakes a little, so only a real move counts (px). */
export const MOVE_PX = 12;

export type Sign =
  | { type: "move"; x: number; y: number; onKeys: boolean }
  | { type: "down"; onKeys: boolean }
  | { type: "key"; key: string };

/** Watches what happens after a note, and says when the logo should come back. */
export function watchForReturn(): (sign: Sign) => boolean {
  let from: { x: number; y: number } | null = null;
  return (sign) => {
    if (sign.type === "key") return sign.key === "Tab";
    if (sign.onKeys) {
      from = null; // still playing
      return false;
    }
    if (sign.type === "down") return true;
    from ??= { x: sign.x, y: sign.y };
    return Math.hypot(sign.x - from.x, sign.y - from.y) >= MOVE_PX;
  };
}
