import handler, { createServerEntry } from "@tanstack/react-start/server-entry";
import { paraglideMiddleware } from "./paraglide/server.js";
import { config } from "./server/config.ts";
import { createNonce, isForeignWrite, withSecurityHeaders } from "./server/security.ts";

/**
 * Einstieg des Servers: je Anfrage eine Nonce für die Skripte (CSP), die Sprache aus Cookie oder Browser
 * (Paraglide, AsyncLocalStorage) und die Sicherheits-Header auf jeder Antwort. Schreibende Anfragen von fremden
 * Seiten lehnt er vorher ab (isForeignWrite).
 */
export default createServerEntry({
  async fetch(request) {
    const nonce = createNonce();
    if (isForeignWrite(request, config().PUBLIC_URL))
      return withSecurityHeaders(new Response("Forbidden", { status: 403 }), nonce, import.meta.env.DEV);
    const response = await paraglideMiddleware(request, ({ request: localized }) =>
      handler.fetch(localized, { context: { nonce } }),
    );
    return withSecurityHeaders(response, nonce, import.meta.env.DEV);
  },
});
