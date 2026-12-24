import { PUBLIC_ONLY } from "./config.ts";

// Visit counts for the hosted site, through a self-hosted Umami server. Off everywhere
// else: the tag is added only in a VITE_PUBLIC_ONLY=1 build that also sets all four
// VITE_STATS_* values, so a clone, `npm run dev` and `npm run alight` never load it.
//
// Only page opens are counted, and only by section: a song, a lesson or a pasted sheet
// never appears in the address that is sent. No cookies. Browsers that ask not to be
// tracked are left out.

export interface StatsSettings {
  /** The address of the Umami script. */
  src?: string;
  /** The address the script sends to: the server, without /api/send. */
  host?: string;
  /** The website id in Umami. */
  id?: string;
  /** The one hostname that is counted, so previews and localhost are not. */
  domain?: string;
}

const BEFORE_SEND = "alightTrimVisit";

/** The script tag's attributes, or null when this build does not count visits. */
export function statsTag(publicOnly: boolean, { src, host, id, domain }: StatsSettings): Record<string, string> | null {
  if (!publicOnly || !src || !host || !id || !domain) return null;
  return {
    src,
    "data-website-id": id,
    "data-host-url": host,
    "data-domains": domain,
    "data-do-not-track": "true",
    "data-before-send": BEFORE_SEND,
  };
}

/** "/song/amazing-grace?x=1#y" becomes "/song"; another site becomes its origin only. */
export function sectionOf(address: string, origin: string): string {
  if (!address) return "";
  try {
    const url = new URL(address, origin);
    if (url.origin !== origin) return url.origin === "null" ? "" : url.origin + "/";
    return "/" + (url.pathname.split("/")[1] ?? "");
  } catch {
    return "";
  }
}

export interface Visit {
  url?: string;
  referrer?: string;
  name?: string;
  [key: string]: unknown;
}

/** What is really sent: page opens only, with both addresses cut down to a section, and no title, which can name a song. */
export function trimVisit(type: string, visit: Visit, origin: string): Visit | null {
  if (type !== "event" || visit.name) return null;
  const { title: _title, ...rest } = visit;
  return { ...rest, url: sectionOf(visit.url ?? "", origin), referrer: sectionOf(visit.referrer ?? "", origin) };
}

/** Add the counting script to the page, if this build has one. */
export function startStats(): void {
  const tag = statsTag(PUBLIC_ONLY, {
    src: import.meta.env?.VITE_STATS_SRC,
    host: import.meta.env?.VITE_STATS_HOST,
    id: import.meta.env?.VITE_STATS_ID,
    domain: import.meta.env?.VITE_STATS_DOMAIN,
  });
  if (!tag) return;
  Object.assign(window, { [BEFORE_SEND]: (type: string, visit: Visit) => trimVisit(type, visit, window.location.origin) });
  const script = document.createElement("script");
  script.defer = true;
  for (const [name, value] of Object.entries(tag)) script.setAttribute(name, value);
  document.head.append(script);
}
