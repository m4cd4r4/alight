// /theory/<page>: title, a chip row of the sections, every section, then the
// link to the next page and back to the index. The section hash
// (/theory/keyboard#middle-c) scrolls to that section; an unknown section
// opens the top of the page. Any page renders from its content data.

import { useEffect, useRef } from "react";
import { navigate } from "../router.ts";
import { BACK_LABEL, nextLabel, nextPage, theoryPath } from "./content/index.ts";
import { TheoryInputProvider } from "./kit/TheoryInput.tsx";
import { TheorySection } from "./TheorySection.tsx";
import { TheoryShell } from "./TheoryShell.tsx";
import type { TheoryPage } from "./types.ts";
import { useHash } from "./useHash.ts";

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function scrollTo(el: Element | null, smooth: boolean) {
  el?.scrollIntoView({ block: "start", behavior: smooth && !reducedMotion() ? "smooth" : "auto" });
}

export function TheoryReader({ page }: { page: TheoryPage }) {
  const hash = useHash();
  const top = useRef<HTMLHeadingElement>(null);
  const arrived = useRef(false);
  const next = nextPage(page.id);

  // Scroll to the hash's section; an unknown one (or none) is the top of the page.
  // The first arrival jumps; a later hash change glides.
  useEffect(() => {
    const target = hash ? document.getElementById(`${page.id}.${hash}`) : null;
    scrollTo(target ?? top.current, arrived.current);
    arrived.current = true;
  }, [page.id, hash]);

  return (
    <TheoryShell back={{ label: BACK_LABEL, to: theoryPath() }}>
      <TheoryInputProvider>
        <article className="th-reader">
          <header className="th-head-block">
            <h1 className="th-h1" ref={top}>
              {page.title}
            </h1>
            <p className="th-lead">{page.line}</p>
            <ul className="th-chips" aria-label={page.title}>
              {page.sections.map((s) => (
                <li key={s.id}>
                  <a
                    className="th-chip"
                    href={theoryPath(s.id)}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollTo(document.getElementById(s.id), true);
                      navigate(theoryPath(s.id), { replace: true });
                    }}
                  >
                    {s.heading}
                  </a>
                </li>
              ))}
            </ul>
          </header>

          {page.sections.map((s) => (
            <TheorySection key={s.id} section={s} />
          ))}

          <nav className="th-foot" aria-label="More pages">
            {next ? (
              <a
                className="th-foot-next"
                href={theoryPath(next.id)}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(theoryPath(next.id));
                }}
              >
                {nextLabel(next.title)}
              </a>
            ) : null}
            <a
              className="th-foot-all"
              href={theoryPath()}
              onClick={(e) => {
                e.preventDefault();
                navigate(theoryPath());
              }}
            >
              {BACK_LABEL}
            </a>
          </nav>
        </article>
      </TheoryInputProvider>
    </TheoryShell>
  );
}
