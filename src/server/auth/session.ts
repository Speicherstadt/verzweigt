import { deleteCookie, getCookie, getRequest, setCookie } from "@tanstack/react-start/server";
import type { Viewer } from "../../lib/types.ts";
import { config, type LoginConfig, loginConfig } from "../config.ts";
import { refreshTokens, type TokenResult, type Tokens } from "./oauth.ts";
import { seal, unseal } from "./seal.ts";

/**
 * Die Sitzung liegt verschlüsselt im Cookie (ARCHITECTURE.md, Login): Tokens von Forgejo und die angemeldete Person.
 * Ein abgelaufenes Access Token wird vor dem Abruf erneuert; Verzweigt hat keine Datenbank, also auch keinen
 * Sitzungsspeicher.
 */

/**
 * Über HTTPS mit dem Präfix __Host-: Dann nimmt der Browser das Cookie nur vom selben Host an, ohne Domain, und eine
 * Nachbar-Subdomain kann kein eigenes unterschieben (Login-CSRF).
 */
export const cookieName = (login: LoginConfig, name: string) =>
  login.publicUrl.startsWith("https://") ? `__Host-${name}` : name;
const SESSION_NAME = "verzweigt_session";
export const sessionCookie = (login: LoginConfig) => cookieName(login, SESSION_NAME);
const PURPOSE = "session";
/** So lange gilt das Refresh Token von Forgejo höchstens (REFRESH_TOKEN_EXPIRATION_TIME, 730 Stunden) */
export const SESSION_MAX_AGE = 730 * 3600;
/** Erneuern, kurz bevor das Access Token abläuft, damit es nicht mitten in einer Seite verfällt */
const REFRESH_MARGIN_MS = 60_000;

export type Session = Tokens & { viewer: Viewer };

export const needsRefresh = (session: Tokens, now: number) => session.expiresAt - REFRESH_MARGIN_MS <= now;

/** Attribute des Sitzungs-Cookies: nur für den Server, nur über HTTPS, wenn Verzweigt so erreichbar ist */
export const cookieOptions = (login: LoginConfig, maxAge: number) => ({
  httpOnly: true,
  secure: login.publicUrl.startsWith("https://"),
  sameSite: "lax" as const,
  path: "/",
  maxAge,
});

export const sealSession = (session: Session, login: LoginConfig) => seal(session, login.secret, PURPOSE);

/**
 * Forgejo macht ein Refresh Token beim Erneuern ungültig. Lädt eine Seite mehrere Daten gleichzeitig, erneuert nur die
 * erste Anfrage; die übrigen warten auf ihr Ergebnis. Eine Minute lang beantwortet dasselbe Ergebnis auch Anfragen,
 * die das alte Cookie noch mitschicken. War Forgejo nicht erreichbar, wird das Ergebnis nicht behalten: Die nächste
 * Anfrage versucht es neu.
 */
const refreshing = new Map<string, Promise<TokenResult>>();

function refreshOnce(login: LoginConfig, refreshToken: string): Promise<TokenResult> {
  const running = refreshing.get(refreshToken);
  if (running) return running;
  const next = refreshTokens(config().FORGEJO_URL, login, refreshToken);
  refreshing.set(refreshToken, next);
  const forget = () => refreshing.delete(refreshToken);
  next.then((result) => {
    if (result === "unavailable") forget();
    else setTimeout(forget, 60_000).unref?.();
  });
  return next;
}

async function loadSession(): Promise<Session | null> {
  const login = loginConfig(config());
  if (!login) return null;
  const name = sessionCookie(login);
  const stored = await unseal<Session>(getCookie(name), login.secret, PURPOSE);
  if (!stored?.accessToken || !stored.viewer) return null;
  if (!needsRefresh(stored, Date.now())) return stored;
  const tokens = await refreshOnce(login, stored.refreshToken);
  // Nicht erreichbar: Cookie behalten, diese Anfrage läuft anonym; abgelehnt: die Sitzung ist vorbei
  if (tokens === "unavailable") return null;
  if (tokens === "rejected") {
    deleteCookie(name, cookieOptions(login, 0));
    return null;
  }
  const session = { ...stored, ...tokens };
  setCookie(name, await sealSession(session, login), cookieOptions(login, SESSION_MAX_AGE));
  return session;
}

/** Je Anfrage nur einmal entschlüsseln und höchstens einmal erneuern */
const perRequest = new WeakMap<Request, Promise<Session | null>>();

/** Die Sitzung der laufenden Anfrage oder null (anonym, abgemeldet oder ohne Login-Konfiguration) */
export function currentSession(): Promise<Session | null> {
  let request: Request | undefined;
  try {
    request = getRequest();
  } catch {
    return Promise.resolve(null);
  }
  const cached = perRequest.get(request);
  if (cached) return cached;
  const loaded = loadSession();
  perRequest.set(request, loaded);
  return loaded;
}

/**
 * Ersetzt die angemeldete Person im Cookie, nachdem sie Name oder Avatar geändert hat; sonst zeigte der Kopf den alten
 * Stand bis zur nächsten Anmeldung. Die Tokens bleiben dieselben.
 */
export async function replaceViewer(viewer: Viewer): Promise<void> {
  const login = loginConfig(config());
  const session = await currentSession();
  if (!login || !session || session.viewer.id !== viewer.id) return;
  const next = { ...session, viewer };
  perRequest.set(getRequest(), Promise.resolve(next));
  setCookie(sessionCookie(login), await sealSession(next, login), cookieOptions(login, SESSION_MAX_AGE));
}
