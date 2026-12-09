// The book icon: a button labelled "Theory" that opens the guide. Play puts it
// beside More and opens the index; a lesson puts it in its header and opens the
// section named in links.ts.

import { navigate } from "../router.ts";
import { BookIcon } from "../v2/icons.tsx";

export const THEORY_LABEL = "Theory";

export function TheoryButton({ to, className }: { to: string; className?: string }) {
  return (
    <button
      type="button"
      className={className ?? "v2-icon-btn"}
      aria-label={THEORY_LABEL}
      title={THEORY_LABEL}
      onClick={() => navigate(to)}
    >
      <BookIcon size={22} />
    </button>
  );
}
