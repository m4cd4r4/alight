// /lessons and /lessons/<id>: the course home and one lesson, framed like a
// Theory page.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { noteName } from "../../hero/keys.ts";
import { MIC_COPY } from "../../mic/copy.ts";
import { SINGLE_NOTE } from "../../mic/match.ts";
import { useMicInput } from "../../mic/useMicInput.ts";
import { useMidiConnect } from "../../midi/useMidiConnect.ts";
import { navigate } from "../../router.ts";
import "../../styles/lessons-course.css";
import { TheoryInputProvider } from "../../theory/kit/TheoryInput.tsx";
import { TheoryShell } from "../../theory/TheoryShell.tsx";
import { CourseHome, ReadingSwitch } from "./CourseHome.tsx";
import { LESSONS, findLesson, forAge } from "./content.ts";
import { COPY, HELPER, lessonOf, otherLesson, partOf, playedFor } from "./copy.ts";
import { keysShown } from "./keys-shown.ts";
import { LessonListPanel, TheoryPanel } from "./panels.tsx";
import { MAP_LESSONS } from "./map.ts";
import { PartView, type Ear } from "./PartView.tsx";
import { HOME, lessonIdIn, movedTo, pathOf } from "./address.ts";
import { Link } from "./paths.tsx";
import { STOP_AFTER, dayOf, nextLesson, sitting } from "./progress.ts";
import { markDay, readPlace, readPlaces, readSettings, savePlace, saveSettings } from "./store.ts";
import type { Lesson } from "./types.ts";
import { SHARPS_FROM, canHear, missesForHelp } from "./walk.ts";
import { usePageTitle } from "../../page-title.ts";

export function CourseRoute({ path }: { path: string }) {
  const moved = movedTo(path, (id) => findLesson(id) !== undefined);
  useEffect(() => {
    if (moved) navigate(moved, { replace: true });
  }, [moved]);
  if (moved) return null;
  const lesson = findLesson(lessonIdIn(path));
  if (!lesson) return <CourseHome />;
  return (
    <TheoryInputProvider key={lesson.id}>
      <LessonPage lesson={lesson} />
    </TheoryInputProvider>
  );
}

/** This sitting, kept while the app is open, so moving between lessons does not restart it. */
let sat: { from: number; last: number } | null = null;
/** The sitting whose stopping point was already suggested. */
let toldFor = 0;

/** Counts this moment as playing. Returns the minutes played, once, when it is time to suggest a stop. */
function minutesToStop(limit: number): number | null {
  sat = sitting(sat, Date.now());
  const minutes = Math.floor((sat.last - sat.from) / 60000);
  if (minutes < limit || toldFor === sat.from) return null;
  toldFor = sat.from;
  return minutes;
}

/** The learner plays an acoustic piano: kept while the app is open, so chord lessons start with "I played it". */
let noCable = false;

/** The part and its buttons are gone, so the reader starts from what was learned. */
const focusOnShow = (el: HTMLElement | null) => el?.focus({ preventScroll: true });

function LessonPage({ lesson }: { lesson: Lesson }) {
  usePageTitle(lesson.title);
  const { midi, view, connectClick } = useMidiConnect();
  const [settings, setSettings] = useState(readSettings);
  const onward = lesson.song ? { to: `/song/${lesson.song.slug}`, label: lesson.song.label } : lesson.onward;
  const parts = useMemo(() => forAge(lesson, settings.age).parts, [lesson, settings.age]);
  const [keys] = useState(() => keysShown(lesson));
  const [start] = useState(() => readPlace(lesson.id));
  const [n, setN] = useState(Math.min(start.part, parts.length - 1));
  /** The saved bar counts only for the part it was saved in, on arrival. */
  const [resume, setResume] = useState({ pass: start.pass, at: start.at });
  const [finished, setFinished] = useState(false);
  /** The last part was played on the beat, so the lesson can say what the learner can do. */
  const [able, setAble] = useState(false);
  /** A stop to suggest, shown with the next part or at the end. */
  const [stopNote, setStopNote] = useState<string | null>(null);
  const [after, setAfter] = useState<Lesson | null>(null);
  const [open, setOpen] = useState<"lessons" | "theory" | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const saved = useRef({ done: start.done, able: start.able, when: start.when });
  const moved = useRef(false);
  /** A part was played on the beat, for a last part that nothing could check. */
  const kept = useRef(false);

  const connected = view.line === "connected";
  const [asked, ask] = useState<string | null>(null);
  const [ranges] = useState(() => [{ start: noteName(keys.wide.low), end: noteName(keys.wide.high) }]);
  const mic = useMicInput(asked ? [asked] : [], ranges, SINGLE_NOTE);
  const { status: micStatus, disconnect: micOff } = mic;
  const micOn = micStatus === "requesting" || micStatus === "ready";
  const [hears] = useState(() => parts.every((p) => canHear(p.targets)));
  /** The microphone cannot check this lesson, or cannot be used here. */
  const alone = !hears || micStatus === "unsupported" || micStatus === "denied";
  const [selfCheck, setSelfCheck] = useState(noCable);
  const ear: Ear = {
    mode: connected ? "off" : micOn ? "mic" : alone && selfCheck ? "self" : "off",
    waiting: micStatus === "requesting" ? MIC_COPY.requesting : mic.calibrating ? MIC_COPY.calibrating : null,
    calibrating: mic.calibrating,
    onNote: mic.onNote,
    ask,
  };
  // A MIDI keyboard is exact, so it takes over.
  useEffect(() => {
    if (connected && micOn) micOff();
  }, [connected, micOn, micOff]);

  useEffect(() => {
    minutesToStop(Infinity);
  }, []);

  /** Something was played: today counts, and this is the lesson played last. */
  const played = useCallback(() => {
    saved.current.when = Date.now();
    markDay(dayOf(saved.current.when));
    sat = sitting(sat, saved.current.when);
  }, []);
  const goTo = (part: number) => {
    moved.current = true;
    setResume({ pass: 0, at: 0 });
    setFinished(false);
    setN(part);
    savePlace(lesson.id, { part, pass: 0, at: 0, ...saved.current });
  };
  const jump = (part: number) => {
    setStopNote(null);
    goTo(part);
  };
  const onNext = (steady: boolean | null) => {
    played();
    kept.current ||= steady === true;
    const canPlay = steady ?? kept.current;
    const minutes = minutesToStop(STOP_AFTER[settings.age]);
    setStopNote(minutes === null ? null : playedFor(minutes));
    if (n + 1 < parts.length) {
      goTo(n + 1);
      return;
    }
    saved.current.done = true;
    saved.current.able ||= canPlay;
    savePlace(lesson.id, { part: 0, pass: 0, at: 0, ...saved.current });
    const next = nextLesson(LESSONS, readPlaces());
    setAfter(next === lesson ? null : next);
    setAble(canPlay);
    setFinished(true);
  };
  const onPlace = useCallback(
    (pass: number, at: number) => {
      played();
      savePlace(lesson.id, { part: n, pass, at, ...saved.current });
    },
    [lesson.id, n, played],
  );

  const part = parts[n];
  const helper = settings.age === "under8" && !finished ? HELPER[part.id] : undefined;
  const earLine = ear.mode === "mic" ? MIC_COPY.lessonOn : ear.mode === "self" && !finished ? (hears ? COPY.noCableOn : COPY.noCableChords) : null;
  /** Where this lesson is in the course. It opens the lesson list. */
  const place = (
    <button type="button" className="lt-map" aria-haspopup="dialog" onClick={() => setOpen("lessons")}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" focusable="false">
        <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
      </svg>
      {lessonOf(lesson.n, MAP_LESSONS.length)}
    </button>
  );
  return (
    <TheoryShell back={{ label: COPY.index, to: HOME }} aside={place} focused>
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
                    onClick={() => jump(i)}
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
            {stopNote ? <p className="th-text">{stopNote}</p> : null}
            <div className="lt-controls">
              {onward ? (
                <Link className="lt-btn is-primary" to={onward.to}>
                  {onward.label}
                </Link>
              ) : null}
              <Link className={onward ? "lt-btn" : "lt-btn is-primary"} to={after ? pathOf(after.id) : HOME}>
                {after ? otherLesson(after.title) : COPY.allLessons}
              </Link>
              <button type="button" className="lt-btn" onClick={() => jump(parts.length - 1)}>
                {COPY.playAgain}
              </button>
            </div>
          </section>
        ) : (
          <PartView
            key={part.id}
            lessonId={lesson.id}
            part={part}
            keys={keys}
            sharps={lesson.n >= SHARPS_FROM}
            pass={resume.pass}
            at={resume.at}
            next={parts[n + 1] ?? null}
            midi={midi}
            ear={ear}
            focus={moved.current}
            helpAfter={missesForHelp(settings.age)}
            aloud={settings.reading === "aloud"}
            paused={open !== null}
            silent={open === "theory"}
            note={stopNote}
            onPlace={onPlace}
            onNext={onNext}
          />
        )}

        <footer className="lt-foot">
          {helper ? (
            <p className="lt-ways lt-helper">
              <strong>{COPY.helper}</strong> {helper}
            </p>
          ) : null}
          <button type="button" className="lt-link" aria-haspopup="dialog" onClick={() => setOpen("theory")}>
            {lesson.theory.label}
          </button>
          {connected || earLine ? <p className="lt-ways">{connected ? COPY.connected : earLine}</p> : <p className="lt-ways lt-hint">{lesson.keysHint}</p>}
          {view.showButton ? (
            <button type="button" className="v2-hero-midi lt-connect" onClick={connectClick} disabled={view.busy}>
              {view.busy ? COPY.connecting : COPY.connect}
            </button>
          ) : null}
          {!connected && !alone && (micOn || !finished) ? (
            <button
              type="button"
              className="v2-hero-midi lt-connect"
              onClick={() => {
                if (micOn) micOff();
                else {
                  noCable = true;
                  setSelfCheck(true);
                  mic.connect();
                }
              }}
            >
              {micOn ? MIC_COPY.lessonStop : MIC_COPY.lessonConnect}
            </button>
          ) : null}
          {!connected && alone && !finished ? (
            <button
              type="button"
              className="v2-hero-midi lt-connect"
              onClick={() => {
                noCable = !selfCheck;
                setSelfCheck(noCable);
              }}
            >
              {selfCheck ? COPY.noCableOff : COPY.noCable}
            </button>
          ) : null}
          {micStatus === "denied" ? (
            <p className="lt-ways" role="status">
              {MIC_COPY.denied}
            </p>
          ) : null}
          {view.note ? (
            <p className="lt-ways" role="status">
              {view.note === "blocked" ? COPY.blocked : COPY.noKeyboard}
            </p>
          ) : null}
          <ReadingSwitch
            value={settings.reading}
            onChange={(reading) => {
              const s = { ...settings, reading };
              saveSettings(s);
              setSettings(s);
            }}
          />
        </footer>
        {open === "lessons" ? <LessonListPanel here={lesson.id} onClose={close} /> : null}
        {open === "theory" ? <TheoryPanel section={lesson.theory.section} midi={midi} onClose={close} /> : null}
      </article>
    </TheoryShell>
  );
}
