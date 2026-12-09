// The frame for every Lessons page: the V2 AppShell with the same top bar and
// phone tab bar as Home, so Lessons reads as part of the one app.

import type { ReactNode } from "react";
import { navigate } from "../../router.ts";
import { AppShell } from "../../v2/AppShell.tsx";
import { NavTabs } from "../../v2/NavTabs.tsx";
import { BrandMark } from "../BrandMark.tsx";

const go = (to: string) => (e: React.MouseEvent) => {
  e.preventDefault();
  navigate(to);
};

export function LessonsShell({ children }: { children: ReactNode }) {
  return (
    <AppShell tabbar={<NavTabs current="lessons" />}>
      <div className="lessons-page lessons-kids">
        <header className="v2-home-bar">
          <a className="v2-home-brand lessons-brand" href="/" aria-label="Alight - home" onClick={go("/")}>
            <BrandMark className="v2-home-mark" />
            <span className="v2-home-name">Alight</span>
          </a>
          <a className="v2-home-barlink" href="/" onClick={go("/")}>
            Home
          </a>
        </header>
        {children}
      </div>
    </AppShell>
  );
}
