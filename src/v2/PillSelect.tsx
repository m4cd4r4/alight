// Pill select - the `Built-in sounds v` dropdown (DESIGN-LANGUAGE.md #3). A
// full-pill dark button with a chevron; opens a panel of large (>=44px) rows for
// kid fingers. Controlled. Shares the popover behaviour with OverflowMenu.

import { usePopover } from "./popover.ts";
import { ChevronIcon, CheckIcon } from "./icons.tsx";

export interface PillOption<T extends string> {
  value: T;
  label: string;
}

interface PillSelectProps<T extends string> {
  options: readonly PillOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Accessible name for the control. */
  label: string;
}

export function PillSelect<T extends string>({
  options,
  value,
  onChange,
  label,
}: PillSelectProps<T>) {
  const { open, setOpen, toggle, triggerRef, panelRef } = usePopover();
  const selected = options.find((o) => o.value === value);

  return (
    <div className="v2-pillselect">
      <button
        ref={triggerRef}
        type="button"
        className="v2-pill"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={toggle}
      >
        <span className="v2-pill-value">{selected?.label ?? "Select"}</span>
        <span className="v2-pill-chevron" data-open={open || undefined}>
          <ChevronIcon size={16} />
        </span>
      </button>
      {open ? (
        <div ref={panelRef} className="v2-listbox" role="listbox" aria-label={label}>
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                className="v2-option"
                data-active={active || undefined}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
              >
                <span className="v2-option-label">{opt.label}</span>
                {active ? (
                  <span className="v2-option-check">
                    <CheckIcon size={16} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
