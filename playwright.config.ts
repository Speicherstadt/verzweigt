import { defineConfig, devices } from "@playwright/test";
import { THEMED_URL, VERZWEIGT_URL } from "./e2e/ports.ts";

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
  projects: [
    // Meldet alice einmal an (e2e/auth.setup.ts); Tests mit Anmeldung laden den gespeicherten Zustand
    { name: "setup", testMatch: "auth.setup.ts", use: { ...devices["Desktop Chrome"] } },
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, dependencies: ["setup"] },
    // axe zusätzlich im zweiten Theme und in Telefon-Breite (kollabierte Felder, Touch-Ziele)
    {
      name: "speicherstadt",
      testMatch: "accessibility.spec.ts",
      use: { ...devices["Desktop Chrome"], baseURL: THEMED_URL },
      dependencies: ["setup"],
    },
    {
      name: "phone",
      testMatch: "accessibility.spec.ts",
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
      dependencies: ["setup"],
    },
  ],
  webServer: {
    command: "bun e2e/server.ts",
    url: `${VERZWEIGT_URL}/`,
    reuseExistingServer: !process.env.CI,
    // Forgejo starten und alle Testdaten anlegen (darunter 10.001 Dateien in acme/many-files) braucht auf dem
    // Runner knapp vier Minuten
    timeout: 480_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
