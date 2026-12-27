import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  build: { target: "chrome120", assetsInlineLimit: 0 },
  // The tests read the real styles (see design.test.ts).
  test: { css: true },
  server: { port: 1420, strictPort: true, proxy: { "/api": "http://127.0.0.1:4317" } },
});
