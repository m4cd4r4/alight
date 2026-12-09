// Play's side of the Intro to the app: reads the device's reveal state, counts a
// finished song (reveal.ts trackFinish), reveals the next feature, and plays its
// one wordless highlight. A feature on the stage glows in place; a feature inside
// More glows the More button, then the control itself the next time More opens.
// A highlight waits while the end-of-song card or the panel covers the stage, and
// when playback reached the last chord, until that card has come and gone.

import { useCallback, useEffect, useRef, useState } from "react";
import {
  finishSong,
  isComplete,
  loadReveal,
  PANEL_FEATURES,
  restartIntro,
  saveReveal,
  setShowAll as withShowAll,
  startTrack,
  trackFinish,
  type Feature,
  type RevealState,
} from "./reveal.ts";
import { FEATURE_NAMES, REVEAL_COPY } from "./reveal-copy.ts";

/** About two seconds of glow (DESIGN: once, then gone). */
export const GLOW_MS = 2200;

export type StageGlow = Feature | "more-button";

export interface IntroReveal {
  showAll: boolean;
  /** Every feature revealed by finishing songs (or the device started full). */
  complete: boolean;
  /** Anything to reset: some feature shows. */
  started: boolean;
  glowStage: StageGlow | null;
  glowPanel: Feature | null;
  /** Screen-reader line for the latest reveal. */
  announce: string;
  setShowAll: (on: boolean) => void;
  restart: () => void;
}

/** The device's reveal state, read once per Play mount. Held by PlayView because what shows gates the playhead's own inputs. */
export function useRevealState() {
  return useState<RevealState>(() => loadReveal());
}

export function useIntroReveal({
  state,
  setState,
  idx,
  count,
  ended,
  playing,
  panelOpen,
}: {
  state: RevealState;
  setState: (s: RevealState) => void;
  idx: number;
  count: number;
  ended: boolean;
  /** Playing or counting in. */
  playing: boolean;
  panelOpen: boolean;
}): IntroReveal {
  const stateRef = useRef(state);
  stateRef.current = state;

  const [pendingStage, setPendingStage] = useState<StageGlow | null>(null);
  const [pendingPanel, setPendingPanel] = useState<Feature | null>(null);
  const [glowStage, setGlowStage] = useState<StageGlow | null>(null);
  const [glowPanel, setGlowPanel] = useState<Feature | null>(null);
  const [announce, setAnnounce] = useState("");

  const commit = useCallback((next: RevealState) => {
    stateRef.current = next;
    setState(next);
    saveReveal(next);
  }, [setState]);

  // Count a finished song. Effects run after commit, so idx/count/ended are the
  // values the player just saw.
  const track = useRef(startTrack(idx, count, ended));
  const playingRef = useRef(playing);
  playingRef.current = playing;
  // Set when playback reached the last chord: its end card is on the way.
  const awaitEnd = useRef(false);
  useEffect(() => {
    const r = trackFinish(track.current, idx, count, ended);
    track.current = r.track;
    if (!r.finished) return;
    const { state: next, revealed } = finishSong(stateRef.current);
    if (!revealed) return;
    commit(next);
    awaitEnd.current = playingRef.current && !ended;
    setAnnounce(REVEAL_COPY.announce(FEATURE_NAMES[revealed]));
    if (PANEL_FEATURES.has(revealed)) {
      setPendingStage("more-button");
      setPendingPanel(revealed);
    } else {
      setPendingStage(revealed);
    }
  }, [idx, count, ended, commit]);

  // Stage highlight: once the end card and the panel are out of the way.
  useEffect(() => {
    if (ended || !playing) awaitEnd.current = false;
    if (!pendingStage || ended || panelOpen || awaitEnd.current) return;
    setGlowStage(pendingStage);
    setPendingStage(null);
  }, [pendingStage, playing, ended, panelOpen]);

  // Panel highlight: the next time More opens. The More button's own glow is then moot.
  useEffect(() => {
    if (!pendingPanel || !panelOpen) return;
    setGlowPanel(pendingPanel);
    setPendingPanel(null);
    setPendingStage((p) => (p === "more-button" ? null : p));
  }, [pendingPanel, panelOpen]);

  useEffect(() => {
    if (!glowStage) return;
    const t = window.setTimeout(() => setGlowStage(null), GLOW_MS);
    return () => window.clearTimeout(t);
  }, [glowStage]);
  useEffect(() => {
    if (!glowPanel) return;
    const t = window.setTimeout(() => setGlowPanel(null), GLOW_MS);
    return () => window.clearTimeout(t);
  }, [glowPanel]);

  const clearGlows = () => {
    setPendingStage(null);
    setPendingPanel(null);
    setGlowStage(null);
    setGlowPanel(null);
  };

  const setShowAll = useCallback(
    (on: boolean) => {
      commit(withShowAll(stateRef.current, on));
      clearGlows();
    },
    [commit],
  );
  const restart = useCallback(() => {
    commit(restartIntro());
    clearGlows();
    setAnnounce("");
  }, [commit]);

  return {
    showAll: state.showAll,
    complete: isComplete(state),
    started: state.showAll || state.level > 0,
    glowStage,
    glowPanel,
    announce,
    setShowAll,
    restart,
  };
}
