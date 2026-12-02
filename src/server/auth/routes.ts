import { config, loginConfig } from "../config.ts";
import { toViewer } from "../forgejo/map.ts";
import { authorizeUrl, codeChallenge, exchangeCode, randomToken, safeRedirect } from "./oauth.ts";
import { seal, unseal } from "./seal.ts";
import { cookieOptions, SESSION_COOKIE, SESSION_MAX_AGE, sealSession } from "./session.ts";

/**
 * Die Handler der Routen unter /auth/ (src/routes/auth/): Anmelden schickt zu Forgejo, der Rückweg tauscht den Code
 * gegen Tokens und setzt das Sitzungs-Cookie, Abmelden löscht es. Den Zustand dazwischen (state, code_verifier, Ziel)
 * hält ein eigenes, kurzlebiges Cookie.
 */

const FLOW_COOKIE = "verzweigt_oauth";
const FLOW_PURPOSE = "oauth";
/** Zeit für die Anmeldung bei Forgejo, danach muss der Ablauf neu beginnen */
const FLOW_MAX_AGE = 600;

type Flow = { state: string; verifier: string; redirect: string };

function serializeCookie(name: string, value: string, options: ReturnType<typeof cookieOptions>): string {
  return [
    `${name}=${value}`,
    `Path=${options.path}`,
    `Max-Age=${options.maxAge}`,
    "HttpOnly",
    "SameSite=Lax",
    ...(options.secure ? ["Secure"] : []),
  ].join("; ");
}

function redirectTo(location: string, cookies: string[] = []): Response {
  const headers = new Headers({ location, "cache-control": "no-store" });
  for (const cookie of cookies) headers.append("set-cookie", cookie);
  return new Response(null, { status: 302, headers });
}

/** GET /auth/login?redirect=/pfad */
export async function startLogin(request: Request): Promise<Response> {
  const login = loginConfig(config());
  if (!login) return new Response("Not found", { status: 404 });
  const flow: Flow = {
    state: randomToken(),
    verifier: randomToken(),
    redirect: safeRedirect(new URL(request.url).searchParams.get("redirect")),
  };
  const cookie = serializeCookie(
    FLOW_COOKIE,
    await seal(flow, login.secret, FLOW_PURPOSE),
    cookieOptions(login, FLOW_MAX_AGE),
  );
  const target = authorizeUrl(config().FORGEJO_URL, login, flow.state, await codeChallenge(flow.verifier));
  return redirectTo(target, [cookie]);
}

const readCookie = (request: Request, name: string) =>
  request.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);

async function fetchViewer(accessToken: string) {
  const response = await fetch(`${config().FORGEJO_URL}/api/v1/user`, {
    headers: { authorization: `token ${accessToken}` },
    signal: AbortSignal.timeout(15_000),
  });
  return response.ok ? toViewer(await response.json()) : null;
}

/** GET /auth/callback?code=…&state=… */
export async function finishLogin(request: Request): Promise<Response> {
  const login = loginConfig(config());
  if (!login) return new Response("Not found", { status: 404 });
  const params = new URL(request.url).searchParams;
  const flow = await unseal<Flow>(readCookie(request, FLOW_COOKIE), login.secret, FLOW_PURPOSE);
  const clearFlow = serializeCookie(FLOW_COOKIE, "", cookieOptions(login, 0));
  const code = params.get("code");
  // Abgebrochen bei Forgejo, abgelaufen oder ein fremder Rückweg (CSRF): zurück, ohne Sitzung
  if (!flow || !code || params.get("state") !== flow.state) return redirectTo(flow?.redirect ?? "/", [clearFlow]);
  const tokens = await exchangeCode(config().FORGEJO_URL, login, code, flow.verifier);
  const viewer = tokens && (await fetchViewer(tokens.accessToken));
  if (!tokens || !viewer) return redirectTo(flow.redirect, [clearFlow]);
  const session = serializeCookie(
    SESSION_COOKIE,
    await sealSession({ ...tokens, viewer }, login),
    cookieOptions(login, SESSION_MAX_AGE),
  );
  return redirectTo(flow.redirect, [clearFlow, session]);
}

/** POST /auth/logout: löscht nur die Sitzung bei Verzweigt; bei Forgejo bleibt man angemeldet */
export async function logout(request: Request): Promise<Response> {
  const login = loginConfig(config());
  const form = await request.formData().catch(() => null);
  const redirect = safeRedirect(form?.get("redirect")?.toString());
  if (!login) return redirectTo(redirect);
  return redirectTo(redirect, [serializeCookie(SESSION_COOKIE, "", cookieOptions(login, 0))]);
}
