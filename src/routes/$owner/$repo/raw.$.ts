import { createFileRoute } from "@tanstack/react-router";
import { serveRaw } from "~/server/raw.ts";

/** Rohdatei über Verzweigt (src/server/raw.ts); keine Seite, nur die Datei */
export const Route = createFileRoute("/$owner/$repo/raw/$")({
  server: {
    handlers: {
      GET: ({ request, params }) => serveRaw(request, params.owner, params.repo, params._splat ?? ""),
    },
  },
});
