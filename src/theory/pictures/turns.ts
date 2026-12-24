// One rhythm picture sounds at a time: starting one stops the one before.

let stopLast: (() => void) | null = null;

/** Call when starting, with how to stop. Whatever had the last turn is stopped. */
export function takeTurn(stop: () => void): void {
  if (stopLast !== null && stopLast !== stop) stopLast();
  stopLast = stop;
}
