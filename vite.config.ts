import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const page = (path: string) => resolve(import.meta.dirname, path);

export default defineConfig({
  // GitHub Pages serves the repo from this folder.
  base: "/react-motion-sites/",
  plugins: [react()],
  build: {
    // Three.js is one large file. It loads on its own, after the page's text.
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: {
        gallery: page("index.html"),
        namesake: page("namesake/index.html"),
        roost: page("roost/index.html"),
        nonpareil: page("nonpareil/index.html"),
        norrvik: page("norrvik/index.html"),
        pellam: page("pellam/index.html"),
        swayne: page("swayne/index.html"),
        pinfold: page("pinfold/index.html"),
        "skerry-line": page("skerry-line/index.html"),
        "cone-nine": page("cone-nine/index.html"),
        "loose-strings": page("loose-strings/index.html"),
        "dry-bunting": page("dry-bunting/index.html"),
      },
    },
  },
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
});
