// One section of a Theory page, top to bottom: heading (it carries the anchor),
// picture, text, Try it, and a closed More. The picture comes from the registry
// by id; a section with no drawing yet shows a labelled placeholder.

import { MORE_LABEL, TRY_LABEL } from "./content/index.ts";
import { PicturePlaceholder } from "./PicturePlaceholder.tsx";
import { PICTURES } from "./pictures/index.ts";
import type { TheorySection as Section } from "./types.ts";

export function TheorySection({ section }: { section: Section }) {
  const draw = PICTURES[section.picture];
  return (
    <section className="th-section" aria-labelledby={section.id}>
      <h2 className="th-h2" id={section.id}>
        {section.heading}
      </h2>
      <div className="th-picture">
        {draw ? draw(section.alt) : <PicturePlaceholder id={section.picture} alt={section.alt} />}
      </div>
      <p className="th-text">
        {section.text.map((line, i) => (
          <span key={i} className="th-line">
            {line}{" "}
          </span>
        ))}
      </p>
      {section.tryIt ? (
        <p className="th-try">
          <span className="th-try-dot" aria-hidden="true" />
          <span className="th-try-label">{TRY_LABEL}</span> {section.tryIt}
        </p>
      ) : null}
      {section.more ? (
        <details className="th-more">
          <summary>{MORE_LABEL}</summary>
          <p>{section.more}</p>
        </details>
      ) : null}
    </section>
  );
}
