import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ALICE_STATE } from "./auth.ts";
import { allPages, signedInPages } from "./pages.ts";

/**
 * Jede Seite läuft durch axe (WCAG 2.1 A und AA), hell und dunkel. checks pages (checks.json) prüft, dass jede Route
 * hier vorkommt; die Pfade stehen in e2e/pages.ts und zur Sicherheit noch einmal hier:
 * "/" "/acme" "/acme/showcase" "/acme/showcase/tree/main/src" "/acme/showcase/blob/main/src/main.ts"
 * "/acme/showcase/commits/main" "/acme/showcase/commit/0000000" "/acme/showcase/releases"
 * "/acme/showcase/tree/${splat}" "/acme/showcase/blob/${splat}" (Ref und Pfad im Splat)
 * "/acme/showcase/issues" "/acme/showcase/issues/1" "/acme/showcase/milestones" "/acme/showcase/pulls"
 * "/acme/showcase/pulls/4" "/acme/showcase/pulls/4/commits" "/acme/showcase/pulls/4/files"
 * "/acme/pipelines/actions" "/acme/pipelines/actions/runs/1"; angemeldet "/explore" "/issues" "/pulls" "/notifications"
 * "/acme/showcase/issues/new" "/acme/governance/settings" "/acme/governance/settings/collaboration"
 * "/acme/governance/settings/branches" "/acme/governance/settings/tags" "/acme/governance/settings/keys"
 * "/acme/governance/settings/hooks" "/acme/governance/settings/mirrors" "/acme/governance/settings/actions"
 * "/org/workshop/settings/actions" "/user/settings/actions" "/user/settings/agents"; "/org/workshop/settings" und
 * "/user/settings" leiten auf Actions weiter
 */

type AxePage = { name: string; path: string };

function axeTests(pages: AxePage[]) {
  for (const scheme of ["light", "dark"] as const) {
    for (const page of pages) {
      test(`axe ${scheme}: ${page.name}`, async ({ page: browser }) => {
        await browser.emulateMedia({ colorScheme: scheme });
        await browser.goto(page.path);
        await browser.waitForLoadState("networkidle");
        const results = await new AxeBuilder({ page: browser })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual(
          [],
        );
      });
    }
  }
}

const anonymous = await allPages();

test.describe("ohne Anmeldung", () => axeTests(anonymous));

test.describe("als alice", () => {
  test.use({ storageState: ALICE_STATE });
  axeTests(signedInPages());
});
