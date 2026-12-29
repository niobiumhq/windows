import { defineConfig } from "@playwright/test";

/** Looks at the finished page, the way GitHub Pages will serve it. Run `npm run build` first. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 4,
  timeout: 40_000,
  retries: 1,
  reporter: [["list"]],
  use: { channel: process.env.NIOBIUM_BROWSER, baseURL: "http://127.0.0.1:4330", viewport: { width: 1280, height: 820 }, permissions: ["clipboard-read", "clipboard-write"] },
  webServer: { command: "npm run preview", url: "http://127.0.0.1:4330/windows/", reuseExistingServer: true },
});
