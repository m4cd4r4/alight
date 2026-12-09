// Kit P: chord pads, as Play's (`.v2-pad`, src/v2/SmartChordRow.tsx): at least
// 56px tall, the chord's name through prettify(), the pad pressed last carrying
// --accent. A pad plays its notes together in one tick; what that does to the
// keys is up to the picture that holds it (onPress).

import { prettify } from "../../music/notes.ts";

export interface PadDef {
  id: string;
  /** The name on the pad. */
  symbol: string;
  /** What a screen reader hears. */
  spoken: string;
}

export function Pads({
  pads,
  current,
  label,
  onPress,
}: {
  pads: readonly PadDef[];
  /** The pad pressed last (or chosen first). */
  current?: string;
  /** The group's accessible name. */
  label: string;
  onPress: (id: string) => void;
}) {
  return (
    <div className="v2-pads th-pads" role="group" aria-label={label} data-count={pads.length}>
      {pads.map((pad) => (
        <button
          key={pad.id}
          type="button"
          className="v2-pad"
          data-current={pad.id === current || undefined}
          aria-label={`Play ${pad.spoken}`}
          // Pointer strikes on down (low latency); Enter and Space do the same from the keyboard.
          onPointerDown={() => onPress(pad.id)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              if (!e.repeat) onPress(pad.id);
            }
          }}
        >
          <span className="v2-pad-name">{prettify(pad.symbol)}</span>
        </button>
      ))}
    </div>
  );
}
