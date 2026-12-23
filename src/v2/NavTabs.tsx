// The phone/tablet-portrait bottom tab bar shared by the song picker, Find and
// the Lessons pages: Home (the four doors), Songs (the song picker), Bring a
// song, Lessons. Rendered into AppShell's `tabbar` slot, hidden on wide screens.

import { navigate } from "../router.ts";

function BringIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M12 15V3" />
      <path d="M8 7l4-4 4 4" />
      <path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
    </svg>
  );
}

function LessonsIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M12 3l9 5-9 5-9-5 9-5z" />
      <path d="M7 10.5V15c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5v-4.5" />
    </svg>
  );
}

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M4 11l8-7 8 7" />
      <path d="M6 10v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-9" />
    </svg>
  );
}

function KeysIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16M15 4v16" />
      <path d="M7.5 4v8M13.5 4v8" strokeWidth="3" />
    </svg>
  );
}

export type Tab = "home" | "play" | "bring" | "lessons";

const TABS: { id: Tab; label: string; Icon: () => React.ReactElement; to: string }[] = [
  { id: "home", label: "Home", Icon: HomeIcon, to: "/" },
  { id: "play", label: "Songs", Icon: KeysIcon, to: "/songs" },
  { id: "bring", label: "Bring a song", Icon: BringIcon, to: "/find" },
  { id: "lessons", label: "Lessons", Icon: LessonsIcon, to: "/lessons" },
];

/** The same three destinations as a desktop rail list (Play's left rail). */
export function NavRailList({ current }: { current?: Tab }) {
  return (
    <div className="v2-home-nav">
      {TABS.map(({ id, label, to }) => (
        <button
          key={id}
          type="button"
          className="v2-nav-btn"
          aria-current={id === current ? "page" : undefined}
          onClick={() => navigate(to)}
        >
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

export function NavTabs({ current }: { current?: Tab }) {
  return (
    <>
      {TABS.map(({ id, label, Icon, to }) => (
        <button
          key={id}
          type="button"
          className="v2-tab"
          data-active={id === current || undefined}
          aria-current={id === current ? "page" : undefined}
          onClick={() => navigate(to)}
        >
          <span className="v2-tab-ico">
            <Icon />
          </span>
          <span className="v2-tab-label">{label}</span>
        </button>
      ))}
    </>
  );
}
