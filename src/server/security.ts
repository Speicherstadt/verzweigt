/**
 * Sicherheits-Header für jede Antwort (ARCHITECTURE.md, Sicherheit). Skripte nur mit der Nonce der Anfrage, keine
 * fremden Quellen außer Bildern über https (Bilder in READMEs, etwa Badges). style-src erlaubt Inline-Stile: Shiki und
 * der Diff-Viewer färben über style-Attribute; Skripte können darüber nicht laufen.
 */

/** Zufällige Nonce, base64 */
export function createNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...bytes));
}

export function contentSecurityPolicy(nonce: string, dev: boolean): string {
  const scripts = dev ? `'self' 'unsafe-inline' 'unsafe-eval'` : `'self' 'nonce-${nonce}' 'strict-dynamic'`;
  return [
    "default-src 'self'",
    `script-src ${scripts}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' https: data:",
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws: wss:" : ""}`,
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/** Strenge Richtlinie für Rohdateien: auch HTML und SVG aus einem Repo führen nichts aus */
export const RAW_CSP = "sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; media-src 'self'";

/** Setzt die Header auf eine Antwort, ohne bereits gesetzte (Rohdateien) zu überschreiben */
export function withSecurityHeaders(response: Response, nonce: string, dev: boolean): Response {
  const headers = new Headers(response.headers);
  if (!headers.has("content-security-policy"))
    headers.set("content-security-policy", contentSecurityPolicy(nonce, dev));
  headers.set("x-content-type-options", "nosniff");
  headers.set("referrer-policy", "strict-origin-when-cross-origin");
  headers.set("permissions-policy", "camera=(), microphone=(), geolocation=(), interest-cohort=()");
  if (!headers.has("x-frame-options")) headers.set("x-frame-options", "DENY");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

/**
 * Schreibende Anfragen (Server-Funktionen per POST, Abmelden) nur von Verzweigt selbst: Das Sitzungs-Cookie ist
 * SameSite=Lax, und zusätzlich lehnt der Server Anfragen ab, die der Browser als fremd kennzeichnet, auch von einer
 * Nachbar-Subdomain wie der von Forgejo (same-site). Ohne Sec-Fetch-Site entscheidet Origin gegen PUBLIC_URL.
 */
export function isForeignWrite(request: Request, publicUrl: string | undefined): boolean {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return false;
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "cross-site" || site === "same-site";
  const origin = request.headers.get("origin");
  if (!origin || !publicUrl) return false;
  return origin !== new URL(publicUrl).origin;
}
