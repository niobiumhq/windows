import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** GitHub Pages serves the site from a folder named after the repository. */
const base = process.env.SITE_BASE ?? "/windows/";

export default defineConfig({
  base,
  plugins: [react()],
  resolve: {
    // The colours, sizes and springs are the app's own files, so the two can't drift apart.
    alias: [{ find: /^@fontsource-variable\/inter/, replacement: resolve(import.meta.dirname, "node_modules/@fontsource-variable/inter") }],
    dedupe: ["motion", "react"],
  },
  server: { port: 1430, fs: { allow: [resolve(import.meta.dirname, "..")] } },
  preview: { port: 4330, strictPort: true, host: "127.0.0.1" },
  build: { target: "es2023" },
  ssr: { noExternal: ["motion"] },
});
