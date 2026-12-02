import { createFileRoute } from "@tanstack/react-router";
import { serveAvatar } from "~/server/raw.ts";

/** Avatare der Forgejo-Instanz über Verzweigt (src/server/raw.ts) */
export const Route = createFileRoute("/api/avatar")({
  server: {
    handlers: {
      GET: ({ request }) => serveAvatar(request),
    },
  },
});
