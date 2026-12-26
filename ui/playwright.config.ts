import { defineConfig } from "@playwright/test";

/** Runs the real interface against the real core, in a browser. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  timeout: 40_000,
  expect: { timeout: 6_000 },
  reporter: [["list"]],
  use: { viewport: { width: 1280, height: 820 }, permissions: ["clipboard-read", "clipboard-write"], trace: "off", screenshot: "only-on-failure" },
});
