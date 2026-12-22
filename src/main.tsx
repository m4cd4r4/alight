import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";
import "./styles/fonts.ts";
import "./styles/colors_and_type.css";
import "./styles/piano.css";
import "./styles/staff.css";
import "./styles/play.css";
import "./styles/load.css";
import "./styles/first-light.css";
import "./styles/lessons.css";
import "./styles/v2-tokens.css";
import "./styles/v2-primitives.css";
import "./styles/v2-home.css";
import "./styles/v2-play.css";
import "./styles/v2-theory.css";
import { loadReveal } from "./v2/reveal.ts";
import { startStats } from "./stats.ts";

// The Intro to the app decides once per device whether Play starts pared back: read
// the song history now, before opening a song records one (intro row 1).
loadReveal();
startStats();

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Root element #root not found");

createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
