// App shell - the responsive frame that replaces V1's five separate top bars
// (DESIGN-LANGUAGE.md "Layout"). This is the empty frame only: Wave 1b ships the
// structure + slots; Wave 2 fills them with wired modules and view content.
//
//   Desktop / tablet-landscape: [ rail (~320px module cards) | stage ], with the
//     transport floating top-left over the stage.
//   Tablet-portrait / phone: single-column stage; the rail is hidden and a
//     bottom tab bar takes over. What the tabs switch is a Wave 2 concern - the
//     frame just gives the region.

import type { ReactNode } from "react";

interface AppShellProps {
  /** Always-visible transport (TransportPill), pinned top-left. */
  transport?: ReactNode;
  /** Left column of ModuleCards on wide screens; hidden on narrow. */
  rail?: ReactNode;
  /** Bottom tab bar on narrow screens; hidden on wide. */
  tabbar?: ReactNode;
  /** The main stage. */
  children: ReactNode;
}

export function AppShell({ transport, rail, tabbar, children }: AppShellProps) {
  return (
    <div className={rail ? "v2-shell" : "v2-shell v2-shell--solo"}>
      {rail ? (
        <aside className="v2-shell-rail" aria-label="Tools">
          {rail}
        </aside>
      ) : null}
      <main className="v2-shell-stage">
        {transport ? <div className="v2-shell-transport">{transport}</div> : null}
        <div className="v2-shell-content">{children}</div>
      </main>
      {tabbar ? (
        <nav className="v2-shell-tabbar" aria-label="Tools">
          {tabbar}
        </nav>
      ) : null}
    </div>
  );
}
