// Dev-only gallery for the V2 primitive kit. Reachable at /v2-kit in `vite dev`
// only (App gates it behind import.meta.env.DEV, so it is tree-shaken out of the
// production bundle). This is the wave's mechanical checker: every primitive in
// its states on one page, plus a live accent switch to prove the "one accent at
// a time" rule and that a picked colour recolours everything active. It also
// becomes the Wave 2 reference surface.

import { useState } from "react";
import { ACCENTS, useAccent } from "../theme.ts";
import {
  AppShell,
  ModuleCard,
  OverflowMenu,
  Segmented,
  PillSelect,
  Knob,
  StepGrid,
  TransportPill,
  makeCells,
} from "./index.ts";

function AccentBar() {
  const { accent, setAccent } = useAccent();
  return (
    <div className="v2-gallery-accents">
      {ACCENTS.map((a) => (
        <button
          key={a.id}
          type="button"
          aria-label={a.label}
          aria-pressed={a.id === accent.id}
          onClick={() => setAccent(a.id)}
          style={{
            width: 32,
            height: 32,
            borderRadius: "50%",
            background: a.color,
            border: a.id === accent.id ? "3px solid var(--v2-text)" : "3px solid transparent",
            cursor: "pointer",
          }}
        />
      ))}
    </div>
  );
}

export function Gallery() {
  const [input, setInput] = useState<"kbd" | "midi">("kbd");
  const [sound, setSound] = useState<"grand" | "upright" | "epiano" | "harp">("grand");
  const [tempo, setTempo] = useState(96);
  const [volume, setVolume] = useState(0.7);
  const [cells, setCells] = useState<boolean[]>(() => {
    const c = makeCells(16);
    c[0] = c[4] = c[8] = c[12] = true;
    return c;
  });
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [solo, setSolo] = useState(false);
  const [lastMenu, setLastMenu] = useState("(none)");

  const soundOptions = [
    { value: "grand" as const, label: "Grand piano" },
    { value: "upright" as const, label: "Upright piano" },
    { value: "epiano" as const, label: "Electric piano" },
    { value: "harp" as const, label: "Harp" },
  ];

  const rail = (
    <>
      <ModuleCard
        name="Sounds"
        draggable
        muteSolo={{ muted, solo, onMute: () => setMuted((m) => !m), onSolo: () => setSolo((s) => !s) }}
        menu={[
          { id: "reverb", label: "Reverb", onSelect: () => setLastMenu("Reverb") },
          { id: "octave", label: "Octave up", onSelect: () => setLastMenu("Octave up") },
        ]}
      >
        <PillSelect options={soundOptions} value={sound} onChange={setSound} label="Instrument" />
      </ModuleCard>

      <ModuleCard name="Tempo" draggable>
        <div style={{ display: "flex", gap: 20 }}>
          <Knob
            label="Tempo"
            min={40}
            max={220}
            step={1}
            value={tempo}
            onChange={setTempo}
            format={(v) => `${v} bpm`}
          />
          <Knob
            label="Volume"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={setVolume}
            format={(v) => `${Math.round(v * 100)}`}
          />
        </div>
      </ModuleCard>

      <ModuleCard name="Input" draggable>
        <Segmented
          label="Input source"
          value={input}
          onChange={setInput}
          segments={[
            { value: "kbd", label: "Computer keys" },
            { value: "midi", label: "MIDI input" },
          ]}
        />
      </ModuleCard>
    </>
  );

  const tabbar = (
    <>
      {["Song", "Chords", "Keys", "Sounds"].map((t) => (
        <button
          key={t}
          type="button"
          style={{
            flex: 1,
            border: "none",
            background: "transparent",
            color: "var(--v2-text-dim)",
            fontSize: 13,
          }}
        >
          {t}
        </button>
      ))}
    </>
  );

  return (
    <AppShell
      transport={
        <TransportPill
          isPlaying={playing}
          onToggle={() => setPlaying((p) => !p)}
          songName="Amazing Grace"
          getCurrentTime={() => (playing ? performance.now() / 1000 : 0)}
        />
      }
      rail={rail}
      tabbar={tabbar}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 720 }}>
        <header>
          <h1 style={{ fontSize: 22, margin: "0 0 8px" }}>V2 primitive kit</h1>
          <p style={{ color: "var(--v2-text-dim)", margin: "0 0 12px" }}>
            Dev-only gallery (Wave 1b). Pick an accent - everything active follows it.
          </p>
          <AccentBar />
        </header>

        <ModuleCard
          name="Sequencer"
          menu={[
            { id: "clear", label: "Clear grid", onSelect: () => setCells(makeCells(16)) },
            { id: "fill", label: "Fill grid", onSelect: () => setCells(Array(16).fill(true)) },
          ]}
        >
          <StepGrid cells={cells} rows={2} cols={16} onChange={setCells} label="Beat grid" />
        </ModuleCard>

        <ModuleCard name="Menus">
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <OverflowMenu
              align="left"
              label="Demo menu"
              items={[
                { id: "a", label: "Rename", onSelect: () => setLastMenu("Rename") },
                { id: "b", label: "Duplicate", onSelect: () => setLastMenu("Duplicate") },
                { id: "c", label: "Active item", active: true, onSelect: () => setLastMenu("Active") },
                { id: "d", label: "Disabled item", disabled: true, onSelect: () => setLastMenu("!") },
              ]}
            />
            <span style={{ color: "var(--v2-text-dim)" }}>Last chosen: {lastMenu}</span>
          </div>
        </ModuleCard>
      </div>
    </AppShell>
  );
}
