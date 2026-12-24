// A link inside the course that moves without loading the page.

import type { ReactNode } from "react";
import { navigate } from "../../router.ts";

export function Link({ to, className, children, here, onGo }: { to: string; className: string; children: ReactNode; /** This is the page already open. */ here?: boolean; onGo?: () => void }) {
  return (
    <a
      className={className}
      href={to}
      aria-current={here ? "page" : undefined}
      onClick={(e) => {
        e.preventDefault();
        onGo?.();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}
