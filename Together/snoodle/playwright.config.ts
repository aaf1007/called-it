import { defineConfig } from "@playwright/test"

const port = Number(process.env.SNOODLE_TEST_PORT ?? 18787)
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error("Invalid test port")
const baseURL = "http://127.0.0.1:" + port

export default defineConfig({
  testDir: "./e2e",
  outputDir: "../test-results/snoodle-" + port,
  reporter: "line",
  workers: 2,
  timeout: 120_000,
  use: { baseURL, isMobile: true, hasTouch: true, locale: "en-US", actionTimeout: 8000 },
  webServer: {
    command: "node e2e/server.mjs " + port,
    url: baseURL + "/app",
    reuseExistingServer: false,
    gracefulShutdown: {signal:"SIGTERM",timeout:5000},
  },
  projects: [
    { name:"webkit", use:{ browserName:"webkit", viewport:{width:390,height:844} } },
    { name:"chromium", use:{ browserName:"chromium", viewport:{width:360,height:700} } },
  ],
})
