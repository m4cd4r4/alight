// Every lesson by stage, with how far each has got. The Lessons home shows it
// down the page, and a lesson opens it in a panel with its own row marked.

import { pathOf } from "./address.ts";
import { LESSONS } from "./content.ts";
import { COPY, partOf } from "./copy.ts";
import { STAGES } from "./map.ts";
import { Link } from "./paths.tsx";
import { isStarted } from "./progress.ts";
import type { Place } from "./store.ts";
import type { Lesson } from "./types.ts";

interface LessonListProps {
  places: Readonly<Record<string, Place | undefined>>;
  /** The lesson to play next. */
  next: Lesson | null;
  /** The id of the lesson that is open. */
  here?: string;
  /** Before moving to a lesson. */
  onGo?: () => void;
}

export function LessonList({ places, next, here, onGo }: LessonListProps) {
  return STAGES.map((s) => (
    <section key={s.n} className="lh-stage" aria-labelledby={`lh-stage-${s.n}`}>
      <h2 className="lh-stage-h" id={`lh-stage-${s.n}`}>
        {s.title}
      </h2>
      <ol className="lh-rows">
        {s.lessons.map((m) => {
          const lesson = LESSONS.find((l) => l.n === m.n);
          const place = lesson && places[lesson.id];
          const text = (
            <>
              <span className="lh-n">{m.n}</span>
              <span className="lh-row-text">
                <span className="lh-row-title">{m.title}</span>
                <span className="lh-row-line">{lesson && place?.able ? lesson.ability : m.skill}</span>
              </span>
              {m.id === here ? <span className="lh-state is-now">{COPY.here}</span> : <State lesson={lesson} place={place} isNext={!!lesson && lesson === next} />}
            </>
          );
          return (
            <li key={m.n}>
              {lesson ? (
                <Link className="lh-row" to={pathOf(lesson.id)} here={m.id === here} onGo={onGo}>
                  {text}
                </Link>
              ) : (
                <div className="lh-row is-off">{text}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  ));
}

function State({ lesson, place, isNext }: { lesson?: Lesson; place?: Place; isNext: boolean }) {
  if (!lesson) return <span className="lh-state">{COPY.notReady}</span>;
  if (place?.done) {
    return (
      <span className="lh-state is-done">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
        {COPY.done}
      </span>
    );
  }
  if (isStarted(place)) return <span className="lh-state is-now">{partOf((place?.part ?? 0) + 1, lesson.parts.length)}</span>;
  return isNext ? <span className="lh-state is-now">{COPY.next}</span> : null;
}
