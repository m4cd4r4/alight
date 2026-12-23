// A link inside the course that moves without loading the page.

import type { ReactNode } from "react";
import { navigate } from "../../router.ts";

export function Link({ to, className, children }: { to: string; className: string; children: ReactNode }) {
  return (
    <a
      className={className}
      href={to}
      onClick={(e) => {
        e.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}
