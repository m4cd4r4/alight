import { flushSync } from "react-dom";
import { lazy, Suspense, useEffect, useState } from "react";
import { Gate } from "./components/Gate.tsx";
import { PUBLIC_ONLY } from "./config.ts";
import { SHARED_SONGS, isFullOnlyPath } from "./features.ts";
import { libraryNow, loadLibrary, useLibrary } from "./data/library-async.ts";
import { isUnlocked } from "./gate.ts";
import { isTheoryPath } from "./theory/path.ts";
import { Doors } from "./v2/Doors.tsx";
import { recordLoad } from "./v2/recent.ts";
import { matchRoute, navigate, useRoutePath } from "./router.ts";
import type { Timeline } from "./music/timeline.ts";
import type { Song } from "./music/types.ts";

// Dev-only primitive-kit gallery (Wave 1b). The whole declaration is gated on
// import.meta.env.DEV so the dynamic import is statically unreachable in a prod
// build - Rollup then never emits the Gallery chunk at all (a top-level lazy()
// import survives tree-shaking even when its only render site is dead code).
const Gallery = import.meta.env.DEV
  ? lazy(() => import("./v2/Gallery.tsx").then((m) => ({ default: m.Gallery })))
  : null;

// Every screen but Home's doors loads on first use. Home is the page most people
// open first, and these screens were half of its script (Lighthouse mobile
// performance fell under the 0.95 CI gate). Each import is also started once the
// page is idle, so moving on from Home rarely waits.
const loadPlayView = () => import("./v2/PlayView.tsx");
const loadLoadView = () => import("./components/LoadView.tsx");
const loadSongs = () => import("./v2/Home.tsx");
const loadTheory = () => import("./theory/TheoryRoute.tsx");
const loadLessonsHome = () => import("./components/LessonsHome.tsx");
const loadLessonView = () => import("./components/LessonView.tsx");
const loadTrial = () => import("./lessons/trial/TrialRoute.tsx");
const loadFreePlay = () => import("./freeplay/FreePlay.tsx");
const PlayView = lazy(() => loadPlayView().then((m) => ({ default: m.PlayView })));
const LoadView = lazy(() => loadLoadView().then((m) => ({ default: m.LoadView })));
const Home = lazy(() => loadSongs().then((m) => ({ default: m.Home })));
const TheoryRoute = lazy(() => loadTheory().then((m) => ({ default: m.TheoryRoute })));
const LessonsHome = lazy(() => loadLessonsHome().then((m) => ({ default: m.LessonsHome })));
const LessonView = lazy(() => loadLessonView().then((m) => ({ default: m.LessonView })));
const TrialRoute = lazy(() => loadTrial().then((m) => ({ default: m.TrialRoute })));
const FreePlay = lazy(() => loadFreePlay().then((m) => ({ default: m.FreePlay })));
// Gated like Gallery: the public build has no analysis backend, and a top-level
// lazy() import would still emit this chunk (check:public-bundle catches it).
const SharedSong = SHARED_SONGS
  ? lazy(() => import("./components/SharedSong.tsx").then((m) => ({ default: m.SharedSong })))
  : null;

/**
 * Fetch the screens Home leads to, 2 s after load and then when the browser is
 * idle, so the downloads never compete with Home's own first paint.
 */
function prefetchScreens() {
  const all = () => {
    for (const load of [loadLibrary, loadPlayView, loadSongs, loadLessonsHome, loadTheory, loadLoadView, loadLessonView, loadFreePlay]) {
      load().catch(() => {}); // a failed prefetch retries on first use
    }
  };
  const idle = () =>
    setTimeout(() => {
      if ("requestIdleCallback" in window) window.requestIdleCallback(all, { timeout: 3000 });
      else all();
    }, 2000);
  if (document.readyState === "complete") idle();
  else window.addEventListener("load", idle, { once: true });
}

/** A loaded song, optionally with a play-along timeline (analysis present). */
interface Loaded {
  song: Song;
  timeline: Timeline | null;
  /** The source video id for an analysed YouTube song - its /s/<id> share key. */
  shareId?: string;
}

/** Absolute URL for a "Copy link" affordance, or undefined off the client. */
function shareUrlFor(pathname: string): string | undefined {
  if (typeof window === "undefined") return undefined;
  return `${window.location.origin}${pathname}`;
}

// Routes:
//   /             Home: four doors (Lessons, Theory, Songs, Free play) + a Continue pill
//                 (the single front door for every player)
//   /songs        the Songs door's song picker - title search, continue, shelves
//   /free-play    the Free play door: no song, whatever is played lights up
//   /theory       the Theory door: the five guide pages (index)
//   /theory/:page one guide page; a section by hash, /theory/keyboard#middle-c
//   /lessons/trial, /lessons/trial/:id  two lessons in the new format; no menu links here
//   /find         bring a song (library / search / paste)
//   /song/:slug   a library song - deep-linkable + shareable
//   /s/:videoId   a shared analysed YouTube song - re-analyses on a cold open
//   /play         a transient song (paste / analysis) held in memory only
export default function App() {
  const path = useRoutePath();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  // The public, PD-only build has nothing gated to protect, so it skips the gate.
  const [unlocked, setUnlocked] = useState(() => PUBLIC_ONLY || isUnlocked());

  // Redirect dead ends back to Home: an unknown song slug, or /play with no song
  // in memory (e.g. a refresh - paste/analysis songs are not deep-linkable).
  const songSlug = matchRoute("/song/:slug", path)?.slug;
  const library = useLibrary(Boolean(songSlug));
  const libraryEntry = songSlug ? library?.find((e) => e.id === songSlug) : undefined;
  const shareId = matchRoute("/s/:videoId", path)?.videoId;
  useEffect(() => {
    // Wait for the library before calling a slug unknown.
    if (songSlug && library && !libraryEntry) navigate("/", { replace: true });
    else if (path === "/play" && !loaded) navigate("/", { replace: true });
    // The public-only build has no analysis backend, so a /s share can't open.
    else if (isFullOnlyPath(path)) navigate("/", { replace: true });
  }, [path, songSlug, library, libraryEntry, loaded]);

  useEffect(prefetchScreens, []);

  // Dev-only kit gallery, reachable before the gate so primitives can be
  // eyeballed without unlocking. Stripped from the production build.
  if (import.meta.env.DEV && Gallery && path === "/v2-kit") {
    return (
      <Suspense fallback={null}>
        <Gallery />
      </Suspense>
    );
  }

  // Library songs get a shareable /song/:slug; an analysed YouTube song gets a
  // shareable /s/<videoId>; everything else is a transient /play.
  const onLoad = (song: Song, timeline: Timeline | null = null, share?: string) => {
    // A library song only reaches here from a screen that loaded the library,
    // which registered it, so this lookup never misses one.
    const slug = libraryNow()?.find((e) => e.song === song)?.id;
    // Home's Continue card and "Your songs" row read this back.
    recordLoad(song, timeline, slug ?? null);
    // flushSync: navigate() re-renders synchronously (useSyncExternalStore), so
    // without it /play renders once with the old `loaded` (null) and the dead-end
    // redirect above bounces straight back to Home when onLoad runs after an await.
    flushSync(() => setLoaded({ song, timeline, shareId: share }));
    navigate(share ? `/s/${share}` : slug ? `/song/${slug}` : "/play");
  };
  // Back from a song lands on the song picker it was chosen from, not the doors.
  const goSongs = () => navigate("/songs");

  if (!PUBLIC_ONLY && !unlocked) {
    return <Gate onUnlock={() => setUnlocked(true)} />;
  }

  const view = (() => {
    if (path === "/") {
      return <Doors onLoad={onLoad} />;
    }
    if (path === "/songs") {
      return <Home onLoad={onLoad} />;
    }
    if (path === "/free-play") return <FreePlay />;
    if (isTheoryPath(path)) {
      return <TheoryRoute path={path} />;
    }

    // Before /lessons/:id, which would take "trial" for a lesson.
    if (path === "/lessons/trial" || path.startsWith("/lessons/trial/")) {
      return <TrialRoute path={path} />;
    }
    if (path === "/lessons") {
      return <LessonsHome />;
    }
    const lessonId = matchRoute("/lessons/:id", path)?.id;
    if (lessonId) {
      // key: each unit starts from its own intro. Without it the next unit
      // inherits the finished unit's phase, step and stars.
      return <LessonView key={lessonId} id={lessonId} />;
    }

    // A song link opened cold: blank until the library arrives (or the effect
    // above sends an unknown slug Home).
    if (songSlug && !libraryEntry) return null;
    if (libraryEntry) {
      return (
        <PlayView
          song={libraryEntry.song}
          timeline={libraryEntry.timeline}
          onBack={goSongs}
          shareUrl={shareUrlFor(`/song/${songSlug}`)}
        />
      );
    }

    // A shared analysed YouTube song: play it if it's the one in memory, else
    // re-analyse it from the link (no persistence yet) before handing it to Play.
    if (shareId && SharedSong) {
      if (loaded?.shareId === shareId) {
        return (
          <PlayView
            song={loaded.song}
            timeline={loaded.timeline}
            onBack={goSongs}
            shareUrl={shareUrlFor(`/s/${shareId}`)}
          />
        );
      }
      return <SharedSong videoId={shareId} onLoad={onLoad} onBrowse={goSongs} />;
    }

    if (path === "/play" && loaded) {
      return (
        <PlayView
          song={loaded.song}
          timeline={loaded.timeline}
          onBack={goSongs}
          onSwap={onLoad}
        />
      );
    }

    return <LoadView onLoad={onLoad} />;
  })();

  // The lazy screens arrive in well under a frame once prefetched; a blank
  // fallback avoids a spinner flash on every move between screens.
  return <Suspense fallback={null}>{view}</Suspense>;
}
