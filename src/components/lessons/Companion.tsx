// Robin - the friendly bird who guides the lessons. A single calm companion
// that reacts to playing: blinks at rest, smiles on a correct note, tilts its
// head on a wrong one, and cheers when a unit is done. Pure SVG; the bounce /
// tilt / blink come from CSS keyed on the mood class (see lessons.css).

export type Mood = "idle" | "happy" | "oops" | "cheer";

const MOUTH: Record<Mood, string> = {
  idle: "M 26 40 Q 32 43 38 40",
  happy: "M 25 39 Q 32 47 39 39",
  oops: "M 28 42 Q 32 39 36 42",
  cheer: "M 24 38 Q 32 50 40 38",
};

export function Companion({ mood = "idle" }: { mood?: Mood }) {
  return (
    <div className={`kid-buddy is-${mood}`} aria-hidden="true">
      <svg viewBox="0 0 64 64" className="kid-buddy-svg">
        {/* tuft */}
        <path d="M30 7 Q32 1 34 7 Q37 4 36 10 Z" className="kb-feather" />
        {/* body */}
        <circle cx="32" cy="34" r="22" className="kb-body" />
        {/* belly */}
        <ellipse cx="32" cy="40" rx="13" ry="15" className="kb-belly" />
        {/* wing - lifts on cheer via CSS */}
        <path d="M12 32 Q6 38 14 46 Q16 40 20 38 Z" className="kb-wing kb-wing-l" />
        <path d="M52 32 Q58 38 50 46 Q48 40 44 38 Z" className="kb-wing kb-wing-r" />
        {/* eyes */}
        <circle cx="26" cy="30" r="3.2" className="kb-eye" />
        <circle cx="38" cy="30" r="3.2" className="kb-eye" />
        {/* cheeks */}
        <circle cx="22" cy="37" r="2.6" className="kb-cheek" />
        <circle cx="42" cy="37" r="2.6" className="kb-cheek" />
        {/* beak */}
        <path d="M30 34 L34 34 L32 38 Z" className="kb-beak" />
        {/* mouth */}
        <path d={MOUTH[mood]} className="kb-mouth" fill="none" />
        {/* feet */}
        <path d="M27 55 l0 4 M37 55 l0 4" className="kb-feet" />
      </svg>
    </div>
  );
}
