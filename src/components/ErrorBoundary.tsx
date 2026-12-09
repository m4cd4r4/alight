// The one error boundary, wrapped around the whole app in main.tsx. Without it
// any error thrown while rendering unmounts everything and leaves a blank page.
// With it the player gets a plain screen and two ways out.

import { Component, type ErrorInfo, type ReactNode } from "react";

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Alight stopped on an error while drawing the screen.", error, info.componentStack);
  }

  // Back or forward leaves the broken screen, so draw the app again.
  private retry = (): void => this.setState({ failed: false });

  componentDidMount(): void {
    window.addEventListener("popstate", this.retry);
  }

  componentWillUnmount(): void {
    window.removeEventListener("popstate", this.retry);
  }

  render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="v2-shell v2-shell--solo">
        <main className="v2-crash" role="alert">
          <h1>Something went wrong</h1>
          <p>This screen stopped working. Try it again, or go back to Home.</p>
          <div className="v2-crash-actions">
            <button type="button" className="v2-find-go" onClick={() => window.location.reload()}>
              Try again
            </button>
            <a className="v2-crash-home" href="/">
              Home
            </a>
          </div>
        </main>
      </div>
    );
  }
}
