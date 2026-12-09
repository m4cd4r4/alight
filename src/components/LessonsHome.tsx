// The Lessons home: a seven-step journey map for a young beginner. Each unit is
// a node on the path; finished ones show a tick and their stars, and the next
// one to play is highlighted. Tapping a node opens the runner at /lessons/:id.

import { UNITS } from "../data/lessons.ts";
import { getProgress, isUnitDone, nextUpId, totalStars, unitStars } from "../lessons/progress.ts";
import { maxStars } from "../lessons/stars.ts";
import { navigate } from "../router.ts";
import { Companion } from "./lessons/Companion.tsx";
import { LessonsShell } from "./lessons/LessonsShell.tsx";
import { StarMeter } from "./lessons/StarMeter.tsx";

export function LessonsHome() {
  const progress = getProgress();
  const nextId = nextUpId(progress);
  const earned = totalStars(progress);

  return (
    <LessonsShell>
      <div className="kid-home">
        <header className="kid-home-head">
          <Companion mood="happy" />
          <div className="kid-home-intro">
            <h1>Learn to Play</h1>
            <p className="kid-home-sub">
              Seven little adventures with Robin. Press the lit key on screen, or plug in a real piano - you'll be
              playing whole songs in no time.
            </p>
            {earned > 0 && (
              <p className="kid-home-tally">
                <svg viewBox="0 0 24 24" className="kid-star is-on" aria-hidden="true">
                  <path d="M12 2l2.9 6.2 6.8.8-5 4.6 1.3 6.7L12 17.8 5.9 21l1.3-6.7-5-4.6 6.8-.8z" />
                </svg>
                {earned} {earned === 1 ? "star" : "stars"} so far
              </p>
            )}
          </div>
        </header>

        <ol className="kid-path">
          {UNITS.map((u) => {
            const done = isUnitDone(u.id, progress);
            const isNext = !done && u.id === nextId;
            const cls = ["kid-node", done ? "is-done" : "", isNext ? "is-next" : ""].filter(Boolean).join(" ");
            return (
              <li key={u.id} className={cls}>
                <button type="button" className="kid-node-btn" onClick={() => navigate(`/lessons/${u.id}`)}>
                  <span className="kid-node-num">{done ? "✓" : u.n}</span>
                  <span className="kid-node-body">
                    <span className="kid-node-title">{u.title}</span>
                    <span className="kid-node-teaches">{u.teaches}</span>
                    {done && <StarMeter total={maxStars(u)} filled={unitStars(u.id, progress)} />}
                  </span>
                  <span className="kid-node-cta">{done ? "Again" : isNext ? "Start" : "Open"}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </LessonsShell>
  );
}
