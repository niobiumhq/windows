import { defineConfig } from "@playwright/test";

/** The installed Windows app. One window, so one test at a time, in order. */
export default defineConfig({
  testDir: "e2e-app",
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
});
