import { createServerFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/react-start/server";
import { MODE_COOKIE, parseMode } from "../../lib/preferences.ts";
import type { AppInfo } from "../../lib/types.ts";
import { config } from "../config.ts";

declare const __VERZWEIGT_VERSION__: string;

/** Was jede Seite über die Instanz wissen muss; im Root-Loader einmal geladen */
export const getAppInfo = createServerFn({ method: "GET" }).handler(async (): Promise<AppInfo> => {
  const { FORGEJO_URL, THEME } = config();
  return {
    forgejoUrl: FORGEJO_URL,
    theme: THEME,
    instance: new URL(FORGEJO_URL).host,
    version: typeof __VERZWEIGT_VERSION__ === "string" ? __VERZWEIGT_VERSION__ : "dev",
  };
});

/** Gespeicherte Wahl hell/dunkel aus dem Cookie, damit SSR die richtige Variante ausliefert */
export const getMode = createServerFn({ method: "GET" }).handler(async () => parseMode(getCookie(MODE_COOKIE)));
