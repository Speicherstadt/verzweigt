import { defineConfig, devices } from "@playwright/test";
import { VERZWEIGT_URL } from "./e2e/ports.ts";

/**
 * E2E gegen ein echtes Forgejo im Container (e2e/server.ts), ohne Mocks. Der Server ist der gebaute (bun run build),
 * damit die Tests dieselbe CSP mit Nonce sehen wie der Betrieb.
 */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: VERZWEIGT_URL,
    trace: "off",
    locale: "en-US",
    timezoneId: "UTC",
    // Ein vorhandenes Chromium statt des heruntergeladenen (etwa in Containern mit vorinstalliertem Browser)
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "bun e2e/server.ts",
    url: `${VERZWEIGT_URL}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
