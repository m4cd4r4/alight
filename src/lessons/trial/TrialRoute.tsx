// /lessons/trial and /lessons/trial/<id>: two lessons in the new format, framed
// like a Theory page. Nothing in the app links here (docs/lessons/PROJECT-PLAN.md,
// row 0); the current Lessons are unchanged.

import { useCallback, useEffect, useRef, useState } from "react";
import { useMidiConnect } from "../../midi/useMidiConnect.ts";
import { matchRoute, navigate } from "../../router.ts";
import "../../styles/lessons-trial.css";
import { theoryPath } from "../../theory/content/index.ts";
import { TheoryInputProvider } from "../../theory/kit/TheoryInput.tsx";
import { TheoryShell } from "../../theory/TheoryShell.tsx";
import { TRIAL_LESSONS, findTrial } from "./content.ts";
import { COPY, otherLesson, partOf } from "./copy.ts";
import { PartView } from "./PartView.tsx";
import { readPlace, savePlace } from "./store.ts";
import type { TrialLesson } from "./types.ts";

const HOME = "/lessons/trial";
const pathOf = (id: string) => `${HOME}/${id}`;

function Link({ to, className, children }: { to: string; className: string; children: React.ReactNode }) {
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

export function TrialRoute({ path }: { path: string }) {
  const id = matchRoute(`${HOME}/:id`, path)?.id;
  const lesson = findTrial(id);
  const unknown = path !== HOME && path !== `${HOME}/` && !lesson;
  useEffect(() => {
    if (unknown) navigate(HOME, { replace: true });
  }, [unknown]);
  if (!lesson) return <TrialIndex />;
  return (
    <TheoryShell key={lesson.id} back={{ label: COPY.index, to: HOME }} focused>
      <TheoryInputProvider>
        <Lesson lesson={lesson} />
      </TheoryInputProvider>
    </TheoryShell>
  );
}

function TrialIndex() {
  return (
    <TheoryShell>
      <section className="th-index" aria-labelledby="lt-index-h">
        <h1 className="th-h1 lt-index-h" id="lt-index-h">
          {COPY.index}
        </h1>
        <p className="th-lead">{COPY.indexLead}</p>
        <ul className="th-cards">
          {TRIAL_LESSONS.map((l) => {
            const place = readPlace(l.id);
            const state = place.done ? COPY.done : place.part > 0 ? partOf(place.part + 1, l.parts.length) : null;
            return (
              <li key={l.id}>
                <Link className="th-card" to={pathOf(l.id)}>
                  <span className="th-card-text">
                    <span className="th-card-title">{l.title}</span>
                    <span className="th-card-line">{l.lead}</span>
                  </span>
                  {state ? <span className="lt-card-state">{state}</span> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </TheoryShell>
  );
}

/** The part and its buttons are gone, so the reader starts from what was learned. */
const focusOnShow = (el: HTMLElement | null) => el?.focus({ preventScroll: true });

function Lesson({ lesson }: { lesson: TrialLesson }) {
  const { midi, view, connectClick } = useMidiConnect();
  const { parts } = lesson;
  const [start] = useState(() => readPlace(lesson.id));
  const [n, setN] = useState(Math.min(start.part, parts.length - 1));
  /** The saved bar counts only for the part it was saved in, on arrival. */
  const [resume, setResume] = useState({ pass: start.pass, at: start.at });
  const [finished, setFinished] = useState(false);
  /** The last part was played on the beat, so the lesson can say what the learner can do. */
  const [able, setAble] = useState(false);
  const everDone = useRef(start.done);
  const moved = useRef(false);

  const goTo = (part: number) => {
    moved.current = true;
    setResume({ pass: 0, at: 0 });
    setFinished(false);
    setN(part);
    savePlace(lesson.id, { part, pass: 0, at: 0, done: everDone.current });
  };
  const onNext = (steady: boolean) => {
    if (n + 1 < parts.length) {
      goTo(n + 1);
      return;
    }
    everDone.current = true;
    savePlace(lesson.id, { part: 0, pass: 0, at: 0, done: true });
    setAble(steady);
    setFinished(true);
  };
  const onPlace = useCallback(
    (pass: number, at: number) => savePlace(lesson.id, { part: n, pass, at, done: everDone.current }),
    [lesson.id, n],
  );

  const part = parts[n];
  const other = TRIAL_LESSONS.find((l) => l.id !== lesson.id);
  const connected = view.line === "connected";
  return (
    <article className="lt-lesson">
      <header>
        <h1 className="th-h1 lt-h1">{lesson.title}</h1>
        <p className="th-lead lt-lead">{lesson.lead}</p>
        <nav aria-label={COPY.parts}>
          <ol className="lt-parts">
            {parts.map((p, i) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="lt-step"
                  data-past={finished || i < n || undefined}
                  aria-current={!finished && i === n ? "step" : undefined}
                  aria-label={`${partOf(i + 1, parts.length)}: ${p.label}`}
                  onClick={() => goTo(i)}
                >
                  <span className="lt-step-bar" />
                  <span className="lt-step-label">{p.label}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </header>

      {finished ? (
        <section className="lt-done" aria-labelledby="lt-done-h">
          <h2 className="th-h2 lt-ability" id="lt-done-h" ref={focusOnShow} tabIndex={-1}>
            {able ? lesson.ability : COPY.end}
          </h2>
          <div className="lt-controls">
            {other ? (
              <Link className="lt-btn is-primary" to={pathOf(other.id)}>
                {otherLesson(other.title)}
              </Link>
            ) : null}
            <button type="button" className="lt-btn" onClick={() => goTo(parts.length - 1)}>
              {COPY.playAgain}
            </button>
          </div>
        </section>
      ) : (
        <PartView
          key={part.id}
          part={part}
          pass={resume.pass}
          at={resume.at}
          nextLabel={parts[n + 1]?.label ?? null}
          midi={midi}
          focus={moved.current}
          onPlace={onPlace}
          onNext={onNext}
        />
      )}

      <footer className="lt-foot">
        <Link className="lt-link" to={theoryPath(lesson.theory.section)}>
          {lesson.theory.label}
        </Link>
        {connected ? <p className="lt-ways">{COPY.connected}</p> : <p className="lt-ways lt-hint">{lesson.keysHint}</p>}
        {view.showButton ? (
          <button type="button" className="v2-hero-midi lt-connect" onClick={connectClick} disabled={view.busy}>
            {view.busy ? COPY.connecting : COPY.connect}
          </button>
        ) : null}
        {view.note ? (
          <p className="lt-ways" role="status">
            {view.note === "blocked" ? COPY.blocked : COPY.noKeyboard}
          </p>
        ) : null}
      </footer>
    </article>
  );
}
