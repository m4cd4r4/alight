// The frame for every Theory and Lessons page: the V2 AppShell with Home's top bar and the
// phone tab bar that Lessons and Songs show, so the reader never strands you
// with only the logo to get out.

import type { ReactNode } from "react";
import { BrandMark } from "../components/BrandMark.tsx";
import { navigate } from "../router.ts";
import { AppShell } from "../v2/AppShell.tsx";
import { NavTabs, type Tab } from "../v2/NavTabs.tsx";

const go = (to: string) => (e: React.MouseEvent) => {
  e.preventDefault();
  navigate(to);
};

interface TheoryShellProps {
  children: ReactNode;
  back?: { label: string; to: string };
  /** Drop the phone tab bar, so the keys and buttons get its room; the back link shows on phones instead. */
  focused?: boolean;
  /** The phone tab this page belongs to. */
  tab?: Tab;
}

export function TheoryShell({ children, back, focused, tab }: TheoryShellProps) {
  return (
    <AppShell tabbar={focused ? undefined : <NavTabs current={tab} />}>
      <div className={focused ? "th-page is-focused" : "th-page"} data-theme="dark">
        <header className="v2-home-bar">
          <a className="v2-home-brand" href="/" aria-label="Alight - home" onClick={go("/")}>
            <BrandMark className="v2-home-mark" />
            <span className="v2-home-name">Alight</span>
          </a>
          {back ? (
            <a className="v2-home-barlink" href={back.to} onClick={go(back.to)}>
              {back.label}
            </a>
          ) : null}
        </header>
        {children}
      </div>
    </AppShell>
  );
}
