// /theory/<page>: title, a picture card for each section, every section, then the
// link to the next page and back to the index. The section hash
// (/theory/keyboard#middle-c) scrolls to that section; an unknown section
// opens the top of the page. Any page renders from its content data.

import { useEffect, useRef } from "react";
import { pathOf } from "../lessons/course/address.ts";
import { COPY, lessonIn } from "../lessons/course/copy.ts";
import { lessonsFor } from "../lessons/course/map.ts";
import { Link } from "../lessons/course/paths.tsx";
import { useMidiConnect } from "../midi/useMidiConnect.ts";
import { usePageTitle } from "../page-title.ts";
import { navigate } from "../router.ts";
import { BACK_LABEL, LAST_LABEL, nextLabel, nextPage, theoryPath } from "./content/index.ts";
import { TheoryInputProvider } from "./kit/TheoryInput.tsx";
import { CardPicture } from "./pictures/cards.tsx";
import { TheorySection } from "./TheorySection.tsx";
import { TheoryShell } from "./TheoryShell.tsx";
import type { TheoryPage } from "./types.ts";
import { useHash } from "./useHash.ts";

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** To a section, or with none to the very top, where the way back is. */
function scrollTo(el: Element | null, smooth: boolean) {
  const behavior = smooth && !reducedMotion() ? "smooth" : "auto";
  if (el) el.scrollIntoView({ block: "start", behavior });
  else window.scrollTo({ top: 0, behavior });
}

export function TheoryReader({ page }: { page: TheoryPage }) {
  const hash = useHash();
  const arrived = useRef(false);
  const next = nextPage(page.id);
  const onward = next ? { to: theoryPath(next.id), label: nextLabel(next.title) } : { to: "/lessons", label: LAST_LABEL };
  const { midi, view, connectClick } = useMidiConnect();
  usePageTitle(page.title);

  // Scroll to the hash's section; an unknown one (or none) is the top of the page.
  // The first arrival jumps; a later hash change glides.
  useEffect(() => {
    const target = hash ? document.getElementById(`${page.id}.${hash}`) : null;
    scrollTo(target, arrived.current);
    arrived.current = true;
  }, [page.id, hash]);

  return (
    <TheoryShell
      back={{ label: BACK_LABEL, to: theoryPath() }}
      aside={
        view.showButton ? (
          <button type="button" className="v2-hero-midi th-connect" onClick={connectClick} disabled={view.busy}>
            {view.busy ? COPY.connecting : COPY.connect}
          </button>
        ) : null
      }
    >
      <TheoryInputProvider midi={midi}>
        <article className="th-reader">
          <header className="th-head-block">
            <h1 className="th-h1">
              {page.title}
            </h1>
            <p className="th-lead">{page.line}</p>
            {view.note ? (
              <p className="th-connect-note" role="status">
                {view.note === "blocked" ? COPY.blocked : COPY.noKeyboard}
              </p>
            ) : null}
            <ul className="th-secs" aria-label={page.title}>
              {page.sections.map((s) => (
                <li key={s.id}>
                  <a
                    className="th-sec"
                    href={theoryPath(s.id)}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollTo(document.getElementById(s.id), true);
                      navigate(theoryPath(s.id), { replace: true });
                    }}
                  >
                    <CardPicture section={s.id} />
                    <span className="th-sec-label">{s.heading}</span>
                  </a>
                </li>
              ))}
            </ul>
          </header>

          {page.sections.map((s) => (
            <TheorySection key={s.id} section={s}>
              <UsedIn section={s.id} />
            </TheorySection>
          ))}

          <nav className="th-foot" aria-label="More pages">
            <a
              className="th-foot-next"
              href={onward.to}
              onClick={(e) => {
                e.preventDefault();
                navigate(onward.to);
              }}
            >
              {onward.label}
            </a>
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

/** The lessons that play what a section explains. */
function UsedIn({ section }: { section: string }) {
  const lessons = lessonsFor(section);
  if (lessons.length === 0) return null;
  return (
    <p className="th-used">
      <span className="th-used-label">{COPY.usedIn}</span>
      {lessons.map((l) => (
        <Link key={l.id} className="th-used-link" to={pathOf(l.id)}>
          {lessonIn(l.n, l.title)}
        </Link>
      ))}
    </p>
  );
}
