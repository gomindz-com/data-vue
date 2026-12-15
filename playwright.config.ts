import { defineConfig } from "@playwright/test";

// Browser suites against a production build. Unit tests (Vitest) live next to the code in lib/.
// Uses the installed Chrome (channel "chrome"), so no browser download is needed.
export default defineConfig({
  testDir: "e2e",
  // Each suite walks one page through a sequence; DuckDB in several tabs at once would compete for memory
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:3123",
    channel: "chrome",
    viewport: { width: 1600, height: 1000 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "app", grepInvert: /@big/ },
    // The 1M-row checks: slower, and they generate an 89 MB file the first time
    { name: "big", grep: /@big/, timeout: 180_000 },
  ],
  webServer: {
    command: "npm run build && npx next start -p 3123",
    url: "http://localhost:3123",
    // Locally, reuse an app that's already running; CI always starts fresh
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
});
