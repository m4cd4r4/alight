// One section of a Theory page, top to bottom: heading (it carries the anchor),
// picture, text, Try it, and three dots at the end of the last line that open More. The picture comes from the registry
// by id; a section with no drawing yet shows a labelled placeholder.

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { DotsIcon } from "../v2/icons.tsx";
import { MORE_LABEL, TRY_LABEL } from "./content/index.ts";
import { PicturePlaceholder } from "./PicturePlaceholder.tsx";
import { PICTURES } from "./pictures/index.ts";
import { markRead, READ_MS } from "./read.ts";
import type { TheorySection as Section } from "./types.ts";

/** Notes a section as read once all its text has been on screen for a while. Scrolling past does not count. */
function useMarkRead({ id, heading }: Section, over: boolean) {
  const text = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = text.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    let timer = 0;
    const io = new IntersectionObserver(
      (entries) => {
        window.clearTimeout(timer);
        if (entries[entries.length - 1].intersectionRatio >= 0.95) {
          timer = window.setTimeout(() => markRead(id, over ? null : { title: heading, when: Date.now() }), READ_MS);
        }
      },
      { threshold: [0, 0.95] },
    );
    io.observe(el);
    return () => {
      window.clearTimeout(timer);
      io.disconnect();
    };
  }, [id, heading, over]);
  return text;
}

/** `over`: shown in a panel over a lesson, so the learner's place stays the lesson. */
export function TheorySection({ section, over = false, children }: { section: Section; over?: boolean; children?: ReactNode }) {
  const text = useMarkRead(section, over);
  const draw = PICTURES[section.picture];
  const [open, setOpen] = useState(false);
  const moreId = useId();
  return (
    <section className="th-section" aria-labelledby={section.id}>
      <h2 className="th-h2" id={section.id}>
        {section.heading}
      </h2>
      <div className="th-picture">
        {draw ? draw(section.alt) : <PicturePlaceholder id={section.picture} alt={section.alt} />}
      </div>
      <div className="th-words" data-more={section.more ? (section.tryIt ? "try" : "text") : undefined}>
        <p className="th-text" ref={text}>
          {section.text.map((line, i) => (
            <span key={i} className="th-line">
              {line}{" "}
            </span>
          ))}
        </p>
        {section.tryIt ? (
          <p className="th-try">
            <span className="th-try-label">{TRY_LABEL}</span> {section.tryIt}
          </p>
        ) : null}
        {section.more ? (
          <button
            type="button"
            className="th-more-btn"
            aria-label={`${MORE_LABEL}: ${section.heading}`}
            aria-expanded={open}
            aria-controls={moreId}
            onClick={() => setOpen(!open)}
          >
            <DotsIcon size={22} />
          </button>
        ) : null}
      </div>
      {section.more ? (
        <p className="th-more" id={moreId} hidden={!open}>
          {section.more}
        </p>
      ) : null}
      {children}
    </section>
  );
}
