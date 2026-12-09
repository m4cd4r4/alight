// Module card - the rounded panel that houses every V2 tool (Song, Chords,
// Keyboard, Sequencer, Sounds). DESIGN-LANGUAGE.md #1: a header row (grip, name,
// optional M/S or overflow) over a body. Presentational: it takes a name and
// children, plus an optional overflow menu and mute/solo pair for mixer rows.

import type { ReactNode } from "react";
import { OverflowMenu, type OverflowItem } from "./OverflowMenu.tsx";
import { GripIcon } from "./icons.tsx";

interface ModuleCardProps {
  name: string;
  children: ReactNode;
  /** Advanced options for this module's `...` menu. Omit for no menu. */
  menu?: OverflowItem[];
  /** Show the drag grip in the header (rail modules are reorderable). */
  draggable?: boolean;
  /** Mute/Solo pair for mixer-style modules; each is a controlled toggle. */
  muteSolo?: {
    muted: boolean;
    solo: boolean;
    onMute: () => void;
    onSolo: () => void;
  };
}

export function ModuleCard({ name, children, menu, draggable, muteSolo }: ModuleCardProps) {
  return (
    <section className="v2-card" aria-label={name}>
      <header className="v2-card-head">
        {draggable ? (
          <span className="v2-card-grip" aria-hidden="true">
            <GripIcon size={16} />
          </span>
        ) : null}
        <h3 className="v2-card-name">{name}</h3>
        <div className="v2-card-actions">
          {muteSolo ? (
            <>
              <button
                type="button"
                className="v2-ms-btn"
                data-active={muteSolo.muted || undefined}
                aria-pressed={muteSolo.muted}
                aria-label={`Mute ${name}`}
                onClick={muteSolo.onMute}
              >
                M
              </button>
              <button
                type="button"
                className="v2-ms-btn"
                data-active={muteSolo.solo || undefined}
                aria-pressed={muteSolo.solo}
                aria-label={`Solo ${name}`}
                onClick={muteSolo.onSolo}
              >
                S
              </button>
            </>
          ) : null}
          {menu && menu.length ? <OverflowMenu items={menu} label={`${name} options`} /> : null}
        </div>
      </header>
      <div className="v2-card-body">{children}</div>
    </section>
  );
}
