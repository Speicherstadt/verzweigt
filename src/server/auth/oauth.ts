import type { LoginConfig } from "../config.ts";

/**
 * OAuth2 mit Forgejo als Anbieter (ARCHITECTURE.md, Login): Authorization Code mit PKCE (S256), die Endpunkte unter
 * /login/oauth/ (routers/web/web.go in Forgejo). Ohne zusätzliche Scopes in der Anwendung bekommt das Token die
 * Rechte `all` der Person (services/auth/method/oauth2.go); es verlässt den Server nie.
 */

const TIMEOUT_MS = 15_000;

/** Pfad des Rückwegs von Forgejo; muss als Redirect-URI der OAuth2-Anwendung eingetragen sein */
export const CALLBACK_PATH = "/auth/callback";

export const callbackUrl = (login: LoginConfig) => `${login.publicUrl}${CALLBACK_PATH}`;

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");

/** Zufallswert für state und code_verifier (43 Zeichen, RFC 7636) */
export const randomToken = () => toBase64Url(crypto.getRandomValues(new Uint8Array(32)));

/** code_challenge zu einem code_verifier nach S256 */
export async function codeChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return toBase64Url(new Uint8Array(digest));
}

/** Adresse der Anmeldeseite von Forgejo, auf die der Browser geschickt wird */
export function authorizeUrl(forgejoUrl: string, login: LoginConfig, state: string, challenge: string): string {
  const url = new URL(`${forgejoUrl}/login/oauth/authorize`);
  url.search = new URLSearchParams({
    client_id: login.clientId,
    redirect_uri: callbackUrl(login),
    response_type: "code",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();
  return url.toString();
}

const LOCAL = "http://verzweigt.invalid";

/**
 * Nur Pfade auf Verzweigt selbst als Ziel nach der Anmeldung, nie eine fremde Adresse (offene Weiterleitung).
 * Ziele mit Steuerzeichen oder Backslash werden abgelehnt, weil Browser jene beim Parsen entfernen und diesen als „/“
 * lesen („/\t/evil“ wird „//evil“); jedes andere muss aufgelöst auf demselben Origin liegen.
 */
export function safeRedirect(target: string | null | undefined): string {
  // biome-ignore lint/suspicious/noControlCharactersInRegex: genau die sollen abgelehnt werden
  if (!target?.startsWith("/") || /[\u0000-\u001f\u007f\\]/.test(target)) return "/";
  const url = new URL(target, LOCAL);
  return url.origin === LOCAL ? `${url.pathname}${url.search}${url.hash}` : "/";
}

export type Tokens = { accessToken: string; refreshToken: string; expiresAt: number };

type TokenResponse = { access_token?: string; refresh_token?: string; expires_in?: number };

/** Macht aus der Antwort des Token-Endpunkts Tokens mit absolutem Ablauf; unvollständig ergibt null */
export function toTokens(body: TokenResponse, now: number): Tokens | null {
  if (!body.access_token || !body.refresh_token) return null;
  const seconds = typeof body.expires_in === "number" && body.expires_in > 0 ? body.expires_in : 3600;
  return { accessToken: body.access_token, refreshToken: body.refresh_token, expiresAt: now + seconds * 1000 };
}

/**
 * Tokens, oder warum nicht: „rejected“, wenn Forgejo den Code oder das Refresh Token ablehnt (dann ist die Sitzung
 * vorbei), „unavailable“ bei Netzwerkfehler, Zeitüberschreitung oder 5xx (dann gilt das Refresh Token weiter).
 */
export type TokenResult = Tokens | "rejected" | "unavailable";

async function requestTokens(forgejoUrl: string, params: Record<string, string>): Promise<TokenResult> {
  try {
    const response = await fetch(`${forgejoUrl}/login/oauth/access_token`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
      body: new URLSearchParams(params),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      console.error(`OAuth token endpoint ${response.status}`);
      return response.status >= 500 ? "unavailable" : "rejected";
    }
    return toTokens((await response.json()) as TokenResponse, Date.now()) ?? "rejected";
  } catch (error) {
    console.error("OAuth token endpoint unreachable:", error instanceof Error ? error.message : error);
    return "unavailable";
  }
}

/** Tauscht den Code aus dem Rückweg gegen Tokens */
export const exchangeCode = (forgejoUrl: string, login: LoginConfig, code: string, verifier: string) =>
  requestTokens(forgejoUrl, {
    grant_type: "authorization_code",
    code,
    code_verifier: verifier,
    redirect_uri: callbackUrl(login),
    client_id: login.clientId,
    client_secret: login.clientSecret,
  });

/** Neues Access Token mit dem Refresh Token; Forgejo macht das alte Refresh Token dabei ungültig */
export const refreshTokens = (forgejoUrl: string, login: LoginConfig, refreshToken: string) =>
  requestTokens(forgejoUrl, {
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    client_id: login.clientId,
    client_secret: login.clientSecret,
  });
