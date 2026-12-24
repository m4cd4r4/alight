// /theory: the five pages as big cards, in the V2 dark look.

import { navigate } from "../router.ts";
import { INDEX_HEADING, PAGES, theoryPath } from "./content/index.ts";
import { TheoryShell } from "./TheoryShell.tsx";
import { usePageTitle } from "../page-title.ts";

function Chevron() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

export function TheoryIndex() {
  usePageTitle(INDEX_HEADING);
  return (
    <TheoryShell>
      <section className="th-index" aria-labelledby="th-index-h">
        <h1 className="th-h1" id="th-index-h">
          {INDEX_HEADING}
        </h1>
        <ul className="th-cards">
          {PAGES.map((p) => (
            <li key={p.id}>
              <a
                className="th-card"
                href={theoryPath(p.id)}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(theoryPath(p.id));
                }}
              >
                <span className="th-card-text">
                  <span className="th-card-title">{p.title}</span>
                  <span className="th-card-line">{p.line}</span>
                </span>
                <span className="th-card-go" aria-hidden="true">
                  <Chevron />
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </TheoryShell>
  );
}
