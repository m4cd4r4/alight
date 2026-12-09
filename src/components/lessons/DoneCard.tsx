// The unit-complete card: Robin cheering, the unit badge, a star tally, and the
// way onward (next adventure / play again / back to the map).

import { nextUnitId } from "../../data/lessons.ts";
import { doneSummary } from "../../lessons/stars.ts";
import { navigate } from "../../router.ts";
import { Companion } from "./Companion.tsx";

interface DoneCardProps {
  unitId: string;
  unitN: number;
  /** The heading, e.g. "Meet Your Hands - done!" (the same words as its voice line). */
  title: string;
  stars: number;
  totalStars: number;
  /** Keys played right this run. */
  notes: number;
  /** The reward song's title, or null when the unit has none. */
  song: string | null;
  /** The song's replay was played without the light coming back. */
  noLight: boolean;
  onReplay: () => void;
}

export function DoneCard({ unitId, unitN, title, stars, totalStars, notes, song, noLight, onReplay }: DoneCardProps) {
  const nextId = nextUnitId(unitId);
  return (
    <div className="kid-done" role="status">
      <Companion mood="cheer" />
      <div className="kid-badge">{unitN}</div>
      <h2 className="kid-done-title">{title}</h2>
      <p className="kid-done-sub">{doneSummary({ notes, song, stars, total: totalStars, noLight })}</p>
      <div className="kid-actions">
        {nextId && (
          <button type="button" className="kid-btn kid-primary" onClick={() => navigate(`/lessons/${nextId}`)}>
            Next adventure →
          </button>
        )}
        <button type="button" className="kid-btn" onClick={onReplay}>Play again</button>
        <button type="button" className="kid-btn" onClick={() => navigate("/lessons")}>Back to map</button>
      </div>
    </div>
  );
}
