import { createServerFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/react-start/server";
import { MODE_COOKIE, parseMode } from "../../lib/preferences.ts";
import type { AppInfo, Viewer } from "../../lib/types.ts";
import { currentSession } from "../auth/session.ts";
import { config, loginConfig } from "../config.ts";

declare const __VERZWEIGT_VERSION__: string;

/** Was jede Seite über die Instanz wissen muss; im Root-Loader einmal geladen */
export const getAppInfo = createServerFn({ method: "GET" }).handler(async (): Promise<AppInfo> => {
  const { FORGEJO_URL, THEME } = config();
  return {
    loginEnabled: loginConfig(config()) !== null,
    forgejoUrl: FORGEJO_URL,
    theme: THEME,
    instance: new URL(FORGEJO_URL).host,
    version: typeof __VERZWEIGT_VERSION__ === "string" ? __VERZWEIGT_VERSION__ : "dev",
  };
});

/** Gespeicherte Wahl hell/dunkel aus dem Cookie, damit SSR die richtige Variante ausliefert */
export const getMode = createServerFn({ method: "GET" }).handler(async () => parseMode(getCookie(MODE_COOKIE)));

/** Die angemeldete Person oder null; An- und Abmelden laden die Seite neu, also gilt das für die ganze Sitzung */
export const getViewer = createServerFn({ method: "GET" }).handler(
  async (): Promise<Viewer | null> => (await currentSession())?.viewer ?? null,
);
