// What opens over a lesson: the lesson list, and the Theory section that
// explains it. The lesson stays where it was underneath (PartView `paused`), so
// closing a panel goes back to the same bar.

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { PAGES, findSection, theoryPath } from "../../theory/content/index.ts";
import type { MidiInput } from "../../midi/useMidiInput.ts";
import { TheoryInputProvider } from "../../theory/kit/TheoryInput.tsx";
import { TheorySection } from "../../theory/TheorySection.tsx";
import { LESSONS } from "./content.ts";
import { COPY, moreOn } from "./copy.ts";
import { LessonList } from "./LessonList.tsx";
import { Link } from "./paths.tsx";
import { nextLesson } from "./progress.ts";
import { readPlaces } from "./store.ts";

/** A modal dialog: Escape, the Close button and a press outside it all close it, and focus goes back to the button that opened it. */
function Panel({ title, wide, onClose, children }: { title: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    el?.showModal();
    el?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "center" });
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? "lp is-wide" : "lp"}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="lp-in">
        <header className="lp-head">
          <p className="lp-title">{title}</p>
          <button type="button" className="lt-btn" onClick={onClose}>
            {COPY.close}
          </button>
        </header>
        <div className="lp-body">{children}</div>
      </div>
    </dialog>
  );
}

export function LessonListPanel({ here, onClose }: { here: string; onClose: () => void }) {
  const [places] = useState(readPlaces);
  return (
    <Panel title={COPY.index} onClose={onClose}>
      <LessonList places={places} next={nextLesson(LESSONS, places)} here={here} onGo={onClose} />
    </Panel>
  );
}

export function TheoryPanel({ section, midi, onClose }: { section: string; midi: MidiInput; onClose: () => void }) {
  const found = findSection(section);
  const page = PAGES.find((p) => p.sections.some((s) => s.id === section));
  if (!found || !page) return null;
  return (
    <Panel title={COPY.theory} wide onClose={onClose}>
      <TheoryInputProvider midi={midi}>
        <TheorySection section={found} over />
      </TheoryInputProvider>
      <Link className="lt-link" to={theoryPath(section)}>
        {moreOn(page.title)}
      </Link>
    </Panel>
  );
}
