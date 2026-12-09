// Inline SVG glyphs for the primitive kit. No icon dependency (the app keeps a
// zero-runtime-dep stance). Each inherits `currentColor` and sizes to 1em.

interface IconProps {
  size?: number;
}

function svg(size: number, children: React.ReactNode) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export const DotsIcon = ({ size = 18 }: IconProps) =>
  svg(size, (
    <>
      <circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ));

export const GripIcon = ({ size = 18 }: IconProps) =>
  svg(size, (
    <>
      <circle cx="9" cy="6" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="15" cy="6" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="9" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="15" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="9" cy="18" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="15" cy="18" r="1.3" fill="currentColor" stroke="none" />
    </>
  ));

export const ChevronIcon = ({ size = 18 }: IconProps) => svg(size, <path d="M6 9l6 6 6-6" />);

export const PlayIcon = ({ size = 20 }: IconProps) =>
  svg(size, <path d="M8 5.5v13l11-6.5-11-6.5z" fill="currentColor" stroke="none" />);

export const PauseIcon = ({ size = 20 }: IconProps) =>
  svg(size, (
    <>
      <rect x="7" y="5.5" width="3.4" height="13" rx="1" fill="currentColor" stroke="none" />
      <rect x="13.6" y="5.5" width="3.4" height="13" rx="1" fill="currentColor" stroke="none" />
    </>
  ));

export const CheckIcon = ({ size = 18 }: IconProps) => svg(size, <path d="M5 12.5l4.5 4.5L19 7" />);

export const PrevIcon = ({ size = 20 }: IconProps) =>
  svg(size, <path d="M15 6l-6 6 6 6" />);

export const NextIcon = ({ size = 20 }: IconProps) =>
  svg(size, <path d="M9 6l6 6-6 6" />);

/** An open book: the Theory guide (Play's stage header and the lesson header). */
export const BookIcon = ({ size = 20 }: IconProps) =>
  svg(size, (
    <>
      <path d="M12 6.5C10.4 5.3 8 4.8 4 5v12.5c4-.2 6.4.3 8 1.5" />
      <path d="M12 6.5c1.6-1.2 4-1.7 8-1.5v12.5c-4-.2-6.4.3-8 1.5" />
      <path d="M12 6.5V19" />
    </>
  ));
