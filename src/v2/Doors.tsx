// Home: the glass-keys hero band (src/hero), then four doors - Lessons,
// Theory, Songs, Free play - and, under them, a Continue pill
// that reopens the song played last in one tap. Wordless enough for a child: big
// drawn doors, one word each. Songs opens the song picker (/songs); Theory opens
// the guide (/theory); Free play opens the no-song keyboard (/free-play). Routes
// and labels live in doors-list.ts, strings in home-copy.ts, styles in v2-home.css.

import { useState } from "react";
import { BrandMark } from "../components/BrandMark.tsx";
import { useLibrary } from "../data/library-async.ts";
import { Hero } from "../hero/Hero.tsx";
import type { Timeline } from "../music/timeline.ts";
import type { Song } from "../music/types.ts";
import { navigate } from "../router.ts";
import { HOME_COPY } from "./home-copy.ts";
import { DOORS_LIST } from "./doors-list.ts";
import { AppShell } from "./AppShell.tsx";
import { PlayIcon } from "./icons.tsx";
import { readRecent, requestResume } from "./recent.ts";
import { resumable } from "./resume.ts";

type LoadHandler = (song: Song, timeline?: Timeline | null) => void;

function go(to: string) {
  return (e: React.MouseEvent) => {
    e.preventDefault();
    navigate(to);
  };
}

function Chevron() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

const TICK = "l4 5 l9 -10";

/** Lessons: a path of steps, two done, one here, a star at the end. */
function LessonsArt() {
  return (
    <svg viewBox="0 0 240 180" aria-hidden="true" focusable="false">
      <path d="M28 150 C 70 150, 70 112, 104 108 S 150 76, 168 62 S 200 40, 212 30" fill="none" stroke="#3a3a3a" strokeWidth="6" strokeLinecap="round" strokeDasharray="2 14" />
      <circle cx="28" cy="150" r="14" fill="var(--accent)" />
      <path d={`M22 150 ${TICK}`} fill="none" stroke="var(--accent-ink)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="104" cy="108" r="14" fill="var(--accent)" />
      <path d={`M98 108 ${TICK}`} fill="none" stroke="var(--accent-ink)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="168" cy="62" r="17" fill="none" stroke="var(--accent)" strokeWidth="4" />
      <circle cx="168" cy="62" r="7" fill="var(--accent)" />
      <path d="M212 14 l5.3 10.8 11.9 1.7 -8.6 8.4 2 11.8 -10.6 -5.6 -10.6 5.6 2 -11.8 -8.6 -8.4 11.9 -1.7z" fill="#3a3a3a" />
    </svg>
  );
}

/** Theory: the staff, three notes climbing, finger numbers 1-3-5. */
function TheoryArt() {
  const notes = [
    { x: 60, y: 150, n: 1, open: false },
    { x: 120, y: 120, n: 3, open: false },
    { x: 180, y: 80, n: 5, open: true },
  ];
  return (
    <svg viewBox="0 0 240 180" aria-hidden="true" focusable="false">
      <g stroke="#4a4a4a" strokeWidth="2">
        {[50, 70, 90, 110, 130].map((y) => (
          <line key={y} x1="16" y1={y} x2="224" y2={y} />
        ))}
        <line x1="16" y1="50" x2="16" y2="130" strokeWidth="3" />
        <line x1="224" y1="50" x2="224" y2="130" />
        <line x1="44" y1="150" x2="76" y2="150" />
      </g>
      {notes.map(({ x, y, n, open }) => (
        <g key={n}>
          <ellipse
            cx={x}
            cy={y}
            rx="12"
            ry="9"
            transform={`rotate(-20 ${x} ${y})`}
            fill={open ? "none" : "var(--hand-right)"}
            stroke={open ? "var(--hand-right)" : undefined}
            strokeWidth={open ? 3 : undefined}
          />
          <line x1={x + 11} y1={y - 2} x2={x + 11} y2={y - 56} stroke="var(--hand-right)" strokeWidth="3" />
          <text x={x + 18} y={y - 4} fill="var(--hand-right)" fontFamily="var(--font-mono, monospace)" fontSize="16">
            {n}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** Songs: a keyboard with one key lit for each hand. */
function SongsArt() {
  const whites = [12, 39, 66, 93, 120, 147, 174, 201];
  return (
    <svg viewBox="0 0 240 180" aria-hidden="true" focusable="false">
      <defs>
        <filter id="v2-doors-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>
      <rect x="56" y="38" width="24" height="112" rx="4" fill="var(--hand-left)" filter="url(#v2-doors-glow)" opacity=".55" />
      <rect x="164" y="38" width="24" height="112" rx="4" fill="var(--hand-right)" filter="url(#v2-doors-glow)" opacity=".55" />
      {whites.map((x) => (
        <rect
          key={x}
          x={x}
          y="36"
          width="25"
          height="116"
          rx="5"
          fill={x === 66 ? "var(--hand-left)" : x === 174 ? "var(--hand-right)" : "#e6e3de"}
        />
      ))}
      <g fill="#151515">
        {[29, 56, 110, 137, 164].map((x) => (
          <rect key={x} x={x} y="36" width="16" height="68" rx="3" />
        ))}
        <rect x="218" y="36" width="8" height="68" rx="2" />
      </g>
      <text x="78.5" y="140" textAnchor="middle" fill="var(--hand-left-ink)" fontFamily="var(--font-mono, monospace)" fontSize="14">
        5
      </text>
      <text x="186.5" y="140" textAnchor="middle" fill="var(--hand-right-ink)" fontFamily="var(--font-mono, monospace)" fontSize="14">
        1
      </text>
    </svg>
  );
}

/** Free play: three lit keys under a chord name. No finger numbers, so it reads differently from Songs. */
function FreePlayArt() {
  const whites = [12, 39, 66, 93, 120, 147, 174, 201];
  const lit = new Set([66, 120, 174]);
  return (
    <svg viewBox="0 0 240 180" aria-hidden="true" focusable="false">
      <defs>
        <filter id="v2-doors-free-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>
      <text x="120" y="26" textAnchor="middle" fill="var(--accent)" fontFamily="var(--font-mono, monospace)" fontSize="26" fontWeight="700">
        C
      </text>
      {[66, 120, 174].map((x) => (
        <rect key={x} x={x - 1} y="62" width="27" height="90" rx="4" fill="var(--hand-right)" filter="url(#v2-doors-free-glow)" opacity=".5" />
      ))}
      {whites.map((x) => (
        <rect key={x} x={x} y="62" width="25" height="90" rx="5" fill={lit.has(x) ? "var(--hand-right)" : "#e6e3de"} />
      ))}
      <g fill="#151515">
        {[29, 56, 110, 137, 164].map((x) => (
          <rect key={x} x={x} y="62" width="16" height="52" rx="3" />
        ))}
        <rect x="218" y="62" width="8" height="52" rx="2" />
      </g>
    </svg>
  );
}

const DOOR_ART: Record<string, () => React.ReactElement> = {
  "/lessons": LessonsArt,
  "/theory": TheoryArt,
  "/songs": SongsArt,
  "/free-play": FreePlayArt,
};

const DOORS = DOORS_LIST.map((door) => ({ ...door, Art: DOOR_ART[door.to] }));

export function Doors({ onLoad }: { onLoad: LoadHandler }) {
  // Read once per visit; the write happens on the way out (a song opens).
  const [recent] = useState(readRecent);
  const library = useLibrary(Boolean(recent.last?.libraryId));
  const resume = resumable(recent, library);

  return (
    <AppShell>
    <div className="v2-doors-page" data-theme="dark">
      <header className="v2-home-bar">
        <span className="v2-home-brand">
          <BrandMark className="v2-home-mark" />
          <span className="v2-home-name">Alight</span>
        </span>
      </header>

      <Hero />

      <nav className="v2-doors" aria-label={HOME_COPY.doorsLabel}>
        {DOORS.map(({ to, label, Art }) => (
          <a key={to} className="v2-door" href={to} onClick={go(to)}>
            <span className="v2-door-art">
              <Art />
            </span>
            <span className="v2-door-foot">
              <span className="v2-door-name">{label}</span>
              <span className="v2-door-go" aria-hidden="true">
                <Chevron />
              </span>
            </span>
          </a>
        ))}
      </nav>

      {resume ? (
        <button
          type="button"
          className="v2-doors-continue"
          aria-label={`${HOME_COPY.continue}: ${resume.title}`}
          onClick={() => {
            const [song, timeline] = resume.play();
            requestResume();
            onLoad(song, timeline);
          }}
        >
          <span className="v2-doors-continue-play" aria-hidden="true">
            <PlayIcon size={22} />
          </span>
          <span className="v2-doors-continue-text">
            <span className="v2-doors-continue-title">{resume.title}</span>
            <span className="v2-doors-continue-sub">
              {resume.artist}
              {resume.progress ? ` · ${resume.progress}` : ""}
            </span>
          </span>
        </button>
      ) : null}

      <footer className="v2-doors-foot">
        <a className="v2-source-link" href={HOME_COPY.sourceUrl} target="_blank" rel="noopener noreferrer">
          {HOME_COPY.sourceCode}
        </a>
      </footer>
    </div>
    </AppShell>
  );
}
