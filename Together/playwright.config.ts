import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "./e2e",
  reporter: "line",
  workers: 2,
  timeout: 45_000,
  use: { isMobile: true, hasTouch: true, locale: "en-US", actionTimeout: 6000 },
  projects: [
    { name: "webkit", use: { browserName: "webkit", viewport: { width: 390, height: 765 } } },
    { name: "chromium", use: { browserName: "chromium", viewport: { width: 360, height: 690 } } },
  ],
})
