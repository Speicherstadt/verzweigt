import type { Page } from "@playwright/test";
import { SEED } from "./seed.ts";

/** Gespeicherte Anmeldung von alice (auth.setup.ts), für Tests mit test.use({ storageState: ALICE_STATE }) */
export const ALICE_STATE = ".e2e/alice.json";
export const ALICE_PASSWORD = "alice-Passw0rd-e2e";

/**
 * Meldet eine Person über Forgejo an, wie im Browser: Verzweigt leitet zu Forgejo, dort Formular und beim ersten Mal
 * die Freigabe der Anwendung (templates/user/auth/grant.tmpl, Knopf #authorize-app), dann zurück zu Verzweigt.
 */
export async function signIn(page: Page, user: string, password: string, redirect = "/"): Promise<void> {
  await page.goto(`/auth/login?redirect=${encodeURIComponent(redirect)}`);
  const forgejo = new URL(page.url()).origin;
  await page.locator("#user_name").fill(user);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  const authorize = page.locator("#authorize-app");
  const back = (url: URL) => url.origin !== forgejo;
  await Promise.race([authorize.waitFor(), page.waitForURL(back)]);
  if (new URL(page.url()).origin === forgejo) {
    await authorize.click();
    await page.waitForURL(back);
  }
}

export const signInAsAlice = (page: Page, redirect = "/") => signIn(page, SEED.user, ALICE_PASSWORD, redirect);
