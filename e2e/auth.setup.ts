import { test as setup } from "@playwright/test";
import { ALICE_STATE, signInAsAlice } from "./auth.ts";

/** Einmal anmelden und den Zustand speichern; die Projekte in playwright.config.ts hängen davon ab */
setup("alice meldet sich an", async ({ page }) => {
  await signInAsAlice(page);
  await page.context().storageState({ path: ALICE_STATE });
});
