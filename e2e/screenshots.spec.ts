import { test } from "@playwright/test";
import { ALICE_STATE } from "./auth.ts";

/**
 * Screenshots der Hauptseiten für README und docs/, hell und dunkel. Läuft nur mit SCREENSHOTS=1 (bun run screenshots);
 * die Bilder landen in docs/screenshots/.
 */

const PAGES = [
  { name: "explore", path: "/" },
  { name: "repo", path: "/acme/showcase" },
  { name: "blob", path: "/acme/showcase/blob/main/src/main.ts#L4-L7" },
  { name: "commits", path: "/acme/showcase/commits/main" },
  { name: "pulls", path: "/acme/review-queue/pulls" },
];

/**
 * Seiten nur mit Anmeldung, als alice: die Inbox mit allen offenen Pull Requests in acme, „Agenten verbinden“, ihr
 * Profil in den Einstellungen, ein Team der Organisation workshop (e2e/seed-orgs.ts) und der Vergleich mit dem
 * Formular für einen neuen Pull Request
 */
const SIGNED_IN = [
  { name: "inbox", path: "/pulls?group=all&owner=acme" },
  { name: "agents", path: "/user/settings/agents" },
  { name: "account", path: "/user/settings" },
  { name: "team", path: "/org/workshop/settings/teams/reviewers" },
  { name: "compare", path: "/acme/showcase/compare/main...develop" },
];

test.skip(!process.env.SCREENSHOTS, "nur mit SCREENSHOTS=1");
test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });

function screenshots(pages: { name: string; path: string }[]) {
  for (const scheme of ["light", "dark"] as const) {
    for (const { name, path } of pages) {
      test(`${name} ${scheme}`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        await page.screenshot({ path: `docs/screenshots/${name}-${scheme}.png` });
      });
    }
  }
}

screenshots(PAGES);

test.describe("als alice", () => {
  test.use({ storageState: ALICE_STATE });
  screenshots(SIGNED_IN);
});
