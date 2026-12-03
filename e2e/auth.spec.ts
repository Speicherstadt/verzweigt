import { expect, test } from "@playwright/test";
import { signInAsAlice } from "./auth.ts";
import { SEED } from "./seed.ts";

/** Anmeldung über Forgejo (OAuth2 mit PKCE) und Abmeldung, ohne gespeicherten Zustand */

test("anonym ist das private Repo nicht zu sehen, angemeldet schon", async ({ page }) => {
  await page.goto(`/${SEED.org}/${SEED.private}`);
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();

  await signInAsAlice(page, `/${SEED.org}/${SEED.private}`);
  await expect(page).toHaveURL(new RegExp(`/${SEED.org}/${SEED.private}$`));
  await expect(page.getByRole("heading", { name: `${SEED.org} ${SEED.private}` })).toBeVisible();
  await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();
});

test("Abmelden führt zurück zur Ansicht ohne Anmeldung", async ({ page }) => {
  await signInAsAlice(page);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Notifications" })).toHaveCount(0);
});

test("Schreibende Anfragen von fremden Seiten lehnt der Server ab", async ({ request }) => {
  const response = await request.post("/auth/logout", {
    headers: { origin: "https://evil.example", "sec-fetch-site": "cross-site" },
    form: { redirect: "/" },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(403);
});

test("Eine Rückleitung auf eine fremde Seite wird zur Startseite", async ({ page }) => {
  await signInAsAlice(page, "//evil.example/");
  await expect(page).toHaveURL(/localhost:\d+\/$/);
});
