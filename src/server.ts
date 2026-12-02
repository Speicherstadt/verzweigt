import handler, { createServerEntry } from "@tanstack/react-start/server-entry";
import { paraglideMiddleware } from "./paraglide/server.js";
import { createNonce, withSecurityHeaders } from "./server/security.ts";

/**
 * Einstieg des Servers: je Anfrage eine Nonce für die Skripte (CSP), die Sprache aus Cookie oder Browser
 * (Paraglide, AsyncLocalStorage) und die Sicherheits-Header auf jeder Antwort.
 */
export default createServerEntry({
  async fetch(request) {
    const nonce = createNonce();
    const response = await paraglideMiddleware(request, ({ request: localized }) =>
      handler.fetch(localized, { context: { nonce } }),
    );
    return withSecurityHeaders(response, nonce, import.meta.env.DEV);
  },
});
