// Plays Robin's current line (again). Shown only when the line has a recorded clip.

export function HearAgain({ again, onClick }: { again: boolean; onClick: () => void }) {
  return (
    <button type="button" className="kid-btn kid-hear" onClick={onClick}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d="M11 5L6 9H3v6h3l5 4V5z" />
        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
        <path d="M18.5 5.5a9 9 0 0 1 0 13" />
      </svg>
      {again ? "Hear it again" : "Hear it"}
    </button>
  );
}
