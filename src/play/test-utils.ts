// Hook-test harness for the play-layer characterization tests. Renders a hook
// with react-test-renderer under node --test (no JSX - node's type stripping
// doesn't transform it) and provides a deterministic frame clock: rAF and
// performance.now() are driven together so the timed rAF clock advances by
// exactly the milliseconds each test asks for.

import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { createElement } from "react";

// react 18 act() checks this flag outside a DOM test environment.
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

export interface HookHarness<P, R> {
  readonly result: R;
  rerender(props: P): void;
  unmount(): void;
}

export function renderHook<P, R>(useHook: (props: P) => R, initialProps: P): HookHarness<P, R> {
  let current: R;
  function Wrapper({ hookProps }: { hookProps: P }) {
    current = useHook(hookProps);
    return null;
  }
  let root: ReactTestRenderer;
  act(() => {
    root = create(createElement(Wrapper, { hookProps: initialProps }));
  });
  return {
    get result() {
      return current!;
    },
    rerender(props: P) {
      act(() => root.update(createElement(Wrapper, { hookProps: props })));
    },
    unmount() {
      act(() => root.unmount());
    },
  };
}

/**
 * Deterministic rAF + performance.now(). install() replaces both globals;
 * frame(ms) advances the clock and runs the callbacks queued for one frame
 * (inside act, so effects and state commits flush like a real frame).
 */
export class FrameClock {
  private now = 0;
  private queue = new Map<number, FrameRequestCallback>();
  private nextId = 1;
  private savedRaf?: typeof requestAnimationFrame;
  private savedCancel?: typeof cancelAnimationFrame;
  private savedNow?: () => number;

  install(): void {
    this.savedRaf = globalThis.requestAnimationFrame;
    this.savedCancel = globalThis.cancelAnimationFrame;
    this.savedNow = performance.now.bind(performance);
    globalThis.requestAnimationFrame = (cb: FrameRequestCallback): number => {
      const id = this.nextId++;
      this.queue.set(id, cb);
      return id;
    };
    globalThis.cancelAnimationFrame = (id: number): void => {
      this.queue.delete(id);
    };
    performance.now = () => this.now;
  }

  uninstall(): void {
    if (this.savedRaf) globalThis.requestAnimationFrame = this.savedRaf;
    if (this.savedCancel) globalThis.cancelAnimationFrame = this.savedCancel;
    if (this.savedNow) performance.now = this.savedNow;
    this.queue.clear();
  }

  /** Advance the clock `ms` and fire the callbacks queued before this frame. */
  frame(ms: number): void {
    this.now += ms;
    const due = [...this.queue.entries()];
    this.queue.clear();
    act(() => {
      for (const [, cb] of due) cb(this.now);
    });
  }

  /** Run `n` frames of `ms` each. */
  frames(n: number, ms: number): void {
    for (let i = 0; i < n; i++) this.frame(ms);
  }
}

export { act };
