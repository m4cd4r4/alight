import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Local mode (`npm run alight`, ALIGHT_LOCAL_CHORDS=1): the browser keeps calling /api/*
// on its own origin and Vite forwards those calls to scripts/local-helper.mjs, which
// serves the same routes the Vercel functions do. No CORS and no env tricks in the app.
const localMode = process.env.ALIGHT_LOCAL_CHORDS === "1";
const helperPort = process.env.ALIGHT_HELPER_PORT || "8474";

export default defineConfig({
  plugins: [react()],
  server: localMode
    ? { proxy: { "/api": { target: `http://127.0.0.1:${helperPort}`, changeOrigin: false } } }
    : {},
});
