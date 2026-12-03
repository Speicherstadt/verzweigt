import { createFileRoute } from "@tanstack/react-router";
import { finishLogin } from "~/server/auth/routes.ts";

/** Rückweg von Forgejo nach der Anmeldung (src/server/auth/routes.ts) */
export const Route = createFileRoute("/auth/callback")({
  server: { handlers: { GET: ({ request }) => finishLogin(request) } },
});
