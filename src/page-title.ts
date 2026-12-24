// The browser tab's title: the screen's name, then the app's. Home keeps the title
// the page came with, which search results show.

import { useEffect } from "react";

const SITE_TITLE = typeof document === "undefined" ? "Alight" : document.title;

export const titleFor = (screen: string | null, site = SITE_TITLE): string => (screen ? `${screen} | Alight` : site);

/** Null on Home. */
export function usePageTitle(screen: string | null): void {
  useEffect(() => {
    document.title = titleFor(screen);
  }, [screen]);
}
