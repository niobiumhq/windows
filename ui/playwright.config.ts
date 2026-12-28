import { defineConfig } from "@playwright/test";

/** Runs the real interface against the real core, in a browser. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  timeout: 40_000,
  // A busy computer now and then drops a connection to the test server.
  retries: 1,
  expect: { timeout: 6_000 },
  reporter: [["list"]],
  use: { channel: process.env.NIOBIUM_BROWSER, viewport: { width: 1280, height: 820 }, permissions: ["clipboard-read", "clipboard-write"], trace: "off", screenshot: "only-on-failure" },
});
