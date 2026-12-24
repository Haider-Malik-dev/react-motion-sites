import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const page = (path: string) => resolve(import.meta.dirname, path);

export default defineConfig({
  // GitHub Pages serves the repo from this folder.
  base: "/react-motion-sites/",
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        gallery: page("index.html"),
        "skerry-line": page("skerry-line/index.html"),
        "cone-nine": page("cone-nine/index.html"),
        "loose-strings": page("loose-strings/index.html"),
        "dry-bunting": page("dry-bunting/index.html"),
      },
    },
  },
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
});
