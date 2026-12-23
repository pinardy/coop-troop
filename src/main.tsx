import "./styles/index.css"; // First, so a component's own styles come after it and win.
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { adoptNight } from "./ui/save/resume";
import { adoptYards } from "./ui/editor/yardcode";
import { readSave } from "./ui/save/save";

// Offline support when served from a real origin. On a single-file preview there is no sw.js, and some
// frames refuse service workers outright; either way the game carries on without one.
if (import.meta.env.PROD && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    try {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    } catch {
      /* no service workers here */
    }
  });
}

function start(kept: unknown) {
  // What the browser has stored, topped up with anything the host kept across a reload.
  const stored = readSave();
  let first = stored;
  if (kept && typeof kept === "object" && "stars" in kept) {
    const { night, yards } = kept as { night?: unknown; yards?: unknown };
    adoptNight(night);
    adoptYards(yards);
    const handed = readSave(kept);
    const stars = { ...handed.stars };
    for (const id of Object.keys(stored.stars).map(Number)) stars[id] = Math.max(stars[id] ?? 0, stored.stars[id]);
    first = { ...handed, stars, endless: Math.max(stored.endless, handed.endless), met: [...new Set([...stored.met, ...handed.met])] };
  }
  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <App first={first} />
    </React.StrictMode>,
  );
}

const hot = (window as { claude?: { hot?: { ready?(go: (data: unknown) => void): void; data?: unknown } } }).claude?.hot;
if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});
