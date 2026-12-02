import { createFileRoute } from "@tanstack/react-router";

/** Lebenszeichen für Container (HEALTHCHECK) und Orchestrierung; fragt Forgejo nicht, damit ein Ausfall dort Verzweigt nicht neu startet */
export const Route = createFileRoute("/healthz")({
  server: {
    handlers: {
      GET: () => new Response("ok", { headers: { "content-type": "text/plain", "cache-control": "no-store" } }),
    },
  },
});
