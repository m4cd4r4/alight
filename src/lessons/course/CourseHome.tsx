// /lessons: the whole course on one page, in Theory's look. The lesson to
// play next is at the top with its own tune; under it every lesson, by stage.

import { useState } from "react";
import { navigate } from "../../router.ts";
import { TheoryShell } from "../../theory/TheoryShell.tsx";
import { Segmented } from "../../v2/Segmented.tsx";
import { hasClip } from "../voice-player.ts";
import { LESSONS } from "./content.ts";
import { COPY, daysPlayed, lessonOf, partOf } from "./copy.ts";
import { courseLines } from "./lines.ts";
import { MAP_LESSONS, STAGES } from "./map.ts";
import { pathOf } from "./address.ts";
import { Link } from "./paths.tsx";
import { TuneRoll } from "./pictures.tsx";
import { daysThisMonth, isStarted, memoryPlace, nextLesson, recallLesson } from "./progress.ts";
import { readDays, readPlaces, readSettings, savePlace, saveSettings, type Age, type Place, type Reading, type Settings } from "./store.ts";
import type { Lesson } from "./types.ts";

const AGES: { value: Age; label: string }[] = [
  { value: "under8", label: COPY.under8 },
  { value: "over8", label: COPY.over8 },
];
const READINGS: { value: Reading; label: string }[] = [
  { value: "aloud", label: COPY.readToMe },
  { value: "self", label: COPY.illRead },
];

/** Every instruction has its recorded clip. Until then the reading switch would do nothing, so it is not shown. */
export const CAN_READ = courseLines(LESSONS).every((l) => hasClip([l]));

export function ReadingSwitch({ value, onChange }: { value: Reading; onChange: (r: Reading) => void }) {
  return CAN_READ ? <Segmented segments={READINGS} value={value} onChange={onChange} label={COPY.reading} /> : null;
}

export function CourseHome() {
  const [places] = useState(readPlaces);
  const [settings, setSettings] = useState(readSettings);
  const [now] = useState(Date.now);
  const change = (s: Settings) => {
    saveSettings(s);
    setSettings(s);
  };
  const next = nextLesson(LESSONS, places);
  const recall = recallLesson(LESSONS, places, now);
  const days = daysThisMonth(readDays(), now);
  return (
    <TheoryShell tab="lessons">
      <div className="th-index lh">
        <header className="lh-head">
          <h1 className="th-h1 lh-h1">{COPY.index}</h1>
          {days > 0 ? <p className="lh-days">{daysPlayed(days)}</p> : null}
        </header>
        {next ? <NextCard lesson={next} place={places[next.id]} /> : <p className="th-lead">{COPY.allDone}</p>}
        {recall ? <Recall lesson={recall} place={places[recall.id]} /> : null}
        <div className="lh-settings">
          <Segmented segments={AGES} value={settings.age} onChange={(age) => change({ ...settings, age })} label={COPY.age} />
          <ReadingSwitch value={settings.reading} onChange={(reading) => change({ ...settings, reading })} />
          <p className="lh-settings-line">{COPY.ageLine}</p>
        </div>
        {STAGES.map((s) => (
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
                    <State lesson={lesson} place={place} isNext={!!lesson && lesson === next} />
                  </>
                );
                return (
                  <li key={m.n}>
                    {lesson ? (
                      <Link className="lh-row" to={pathOf(lesson.id)}>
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
        ))}
      </div>
    </TheoryShell>
  );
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
  return <span className={isNext ? "lh-state is-now" : "lh-state"}>{isNext ? COPY.next : COPY.open}</span>;
}

function NextCard({ lesson, place }: { lesson: Lesson; place?: Place }) {
  const going = isStarted(place);
  const part = lesson.parts[Math.min(place?.part ?? 0, lesson.parts.length - 1)];
  const tune = lesson.parts[0];
  return (
    <section className="lh-next" aria-labelledby="lh-next-h">
      <div className="lh-next-top">
        <div className="lh-next-text">
          <p className="lh-eyebrow">{lessonOf(lesson.n, MAP_LESSONS.length)}</p>
          <h2 className="lh-next-h" id="lh-next-h">
            {lesson.title}
          </h2>
          <p className="lh-next-line">{going ? `${partOf(lesson.parts.indexOf(part) + 1, lesson.parts.length)}: ${part.label}` : lesson.lead}</p>
        </div>
        <Link className="lt-btn is-primary" to={pathOf(lesson.id)}>
          {going ? COPY.carryOn : COPY.startLesson}
        </Link>
      </div>
      <TuneRoll part={tune} marks={tune.targets.map(() => "todo" as const)} at={0} beat={null} letters short />
    </section>
  );
}

/** The tune from last time, opened at its part with no light. */
function Recall({ lesson, place }: { lesson: Lesson; place?: Place }) {
  const open = () => {
    if (place) savePlace(lesson.id, { ...place, ...memoryPlace(lesson), at: 0 });
    navigate(pathOf(lesson.id));
  };
  return (
    <section className="lh-recall" aria-label={COPY.lastTime}>
      <p className="lh-recall-text">
        <strong>{COPY.lastTime}</strong> {lesson.title}
      </p>
      <button type="button" className="lt-btn" onClick={open}>
        {COPY.fromMemory}
      </button>
    </section>
  );
}
