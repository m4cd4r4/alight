// The Alight logomark: a piano key lit with a warm ember glow (two white keys
// split by a grey seam, a narrow black key on top). Tight framing for inline /
// topbar use. Colours are fixed - the mark is not monochrome - so it reads the
// same on light and dark chrome; a faint key outline keeps it legible on a
// near-white background.

import { useId } from "react";

export function BrandMark({ className = "wordmark-mark" }: { className?: string }) {
  const halo = `bm-${useId().replace(/[:]/g, "")}`;
  return (
    <svg className={className} viewBox="0 0 44 72" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={halo} cx="50%" cy="54%" r="58%">
          <stop offset="0%" stopColor="#F4B86F" stopOpacity="0.78" />
          <stop offset="55%" stopColor="#E29C53" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#E29C53" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="22" cy="38" rx="20" ry="28" fill={`url(#${halo})`} />
      <rect x="20.4" y="6" width="3.2" height="60" fill="#E4D8C5" />
      <path d="M8 6 Q6 6 6 8 L6 64 Q6 66 8 66 L20.4 66 L20.4 6 Z" fill="#FBF6EE" stroke="#E2D6C2" strokeWidth="0.7" />
      <path d="M23.6 6 L36 6 Q38 6 38 8 L38 64 Q38 66 36 66 L23.6 66 Z" fill="#FBF6EE" stroke="#E2D6C2" strokeWidth="0.7" />
      <rect x="16" y="6" width="12" height="34" rx="1.5" fill="#2A2118" />
    </svg>
  );
}
