// The `...` overflow menu - the progressive-disclosure mechanism of the whole V2
// UI (DESIGN-LANGUAGE.md #8). EVERY advanced option lives behind one of these,
// so the default face of a module stays 0-2 controls. Big rows for kid fingers.

import { usePopover } from "./popover.ts";
import { DotsIcon } from "./icons.tsx";

export interface OverflowItem {
  id: string;
  label: string;
  onSelect: () => void;
  /** Renders lit (accent) - e.g. an active toggle. */
  active?: boolean;
  /** Dimmed + non-interactive. */
  disabled?: boolean;
}

interface OverflowMenuProps {
  items: OverflowItem[];
  /** Accessible name for the trigger; defaults to "More". */
  label?: string;
  /** Menu opens to the left of the trigger (for right-aligned card headers). */
  align?: "left" | "right";
}

export function OverflowMenu({ items, label = "More", align = "right" }: OverflowMenuProps) {
  const { open, setOpen, toggle, triggerRef, panelRef } = usePopover();

  return (
    <div className="v2-overflow">
      <button
        ref={triggerRef}
        type="button"
        className="v2-icon-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={toggle}
      >
        <DotsIcon />
      </button>
      {open ? (
        <div
          ref={panelRef}
          className={`v2-menu v2-menu--${align}`}
          role="menu"
          aria-label={label}
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              className="v2-menu-item"
              // aria-disabled (not the `disabled` attribute) keeps the item
              // focusable/announced; the guard below blocks activation.
              aria-disabled={item.disabled || undefined}
              data-active={item.active || undefined}
              onClick={() => {
                if (item.disabled) return;
                item.onSelect();
                setOpen(false);
                triggerRef.current?.focus();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
