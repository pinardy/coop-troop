import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// Single-file output, as Pecking Order and Cluck & Cover do it, so the game can be hosted as one self-contained HTML page.
export default defineConfig({
  base: "./",
  plugins: [react(), viteSingleFile()],
  // Some tests play whole nights, which is slow on a busy machine.
  test: { testTimeout: 60000 },
  build: { outDir: "dist", target: "es2020" },
});
