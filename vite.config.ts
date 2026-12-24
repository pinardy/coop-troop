import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

/**
 * No words come out smaller than the stage says they may. Nearly every size in the styles is in em, and one inside another
 * soon came to eight pixels on a phone, so each is held to `--least`, which the stage sets (see stage.tsx). It is done here,
 * once, so that a new style need not think of it. A size that is not so many em and nothing else is left as it was written.
 */
const least = {
  postcssPlugin: "least",
  Declaration: {
    "font-size": (d: { value: string }) => {
      if (/^[\d.]+em$/.test(d.value)) d.value = `max(var(--least, 0px), ${d.value})`;
    },
  },
};

// Single-file output, as Pecking Order and Cluck & Cover do it, so the game can be hosted as one self-contained HTML page.
export default defineConfig({
  base: "./",
  plugins: [react(), viteSingleFile()],
  css: { postcss: { plugins: [least] } },
  // Some tests play whole nights, which is slow on a busy machine.
  test: { testTimeout: 60000 },
  build: { outDir: "dist", target: "es2020" },
});
