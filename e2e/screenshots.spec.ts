import { readdirSync, readFileSync } from "node:fs";
import { test } from "@playwright/test";
import { ALICE_STATE } from "./auth.ts";
import { VERZWEIGT_URL } from "./ports.ts";

/**
 * Screenshots der Hauptseiten für README und docs/, hell und dunkel. Läuft nur mit SCREENSHOTS=1 (bun run screenshots);
 * die Bilder landen in docs/screenshots/. Auf Deutsch entstehen nur die, die docs/de/ als screenshots/de/… verlinkt, in
 * docs/screenshots/de/.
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

const GERMAN_PICTURES = new Set(
  readdirSync("docs/de")
    .filter((file) => file.endsWith(".md"))
    .flatMap((file) => [...readFileSync(`docs/de/${file}`, "utf8").matchAll(/screenshots\/de\/([\w-]+)\.png/g)])
    .map(([, picture]) => picture),
);

function screenshots(pages: { name: string; path: string }[], lang: "en" | "de" = "en") {
  const folder = lang === "en" ? "docs/screenshots" : `docs/screenshots/${lang}`;
  for (const scheme of ["light", "dark"] as const) {
    for (const { name, path } of pages) {
      if (lang === "de" && !GERMAN_PICTURES.has(`${name}-${scheme}`)) continue;
      test(`${lang === "en" ? "" : `${lang} `}${name} ${scheme}`, async ({ page }) => {
        // Das Cookie geht der Browsersprache vor, und die gespeicherte Anmeldung bringt das englische mit
        if (lang === "de") {
          await page.context().addCookies([{ name: "verzweigt-locale", value: lang, url: VERZWEIGT_URL }]);
        }
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        await page.screenshot({ path: `${folder}/${name}-${scheme}.png` });
      });
    }
  }
}

screenshots(PAGES);

test.describe("als alice", () => {
  test.use({ storageState: ALICE_STATE });
  screenshots(SIGNED_IN);
});

test.describe("auf Deutsch", () => {
  test.use({ locale: "de-DE" });
  screenshots(PAGES, "de");

  test.describe("als alice", () => {
    test.use({ storageState: ALICE_STATE });
    screenshots(SIGNED_IN, "de");
  });
});
