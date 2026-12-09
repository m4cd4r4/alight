// Play's own BarStaff (src/components/BarStaff.tsx), drawn from a chord list,
// with the playhead held on one step and nothing pressable. The staff in Theory
// is the staff in Play, so the two cannot drift apart. Fingering is on.
// `fit` lays the bars out as a phone does (one line of two bars at a readable
// scale), so a short run of bars fills its box and never scrolls sideways.

import { useMemo } from "react";
import { BarStaff } from "../../components/BarStaff.tsx";
import { voiceSong } from "../../music/voicing.ts";

const noop = () => {};

/** Takes the staff out of the tab order and the pointer's reach. */
const makeInert = (el: HTMLDivElement | null) => {
  if (el) el.setAttribute("inert", "");
};

export function StaticBarStaff({ chords, activeStep, fit }: { chords: readonly string[]; activeStep: number; fit?: boolean }) {
  const steps = useMemo(() => voiceSong([...chords], "beginner"), [chords]);
  return (
    <div className="th-barstaff" ref={makeInert}>
      <BarStaff steps={steps} perChord={1} grouped={false} activeStep={activeStep} fingering onSelect={noop} phone={fit ? true : undefined} />
    </div>
  );
}
