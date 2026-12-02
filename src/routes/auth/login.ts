import { createFileRoute } from "@tanstack/react-router";
import { startLogin } from "~/server/auth/routes.ts";

/** Anmelden: weiter zu Forgejo (src/server/auth/routes.ts) */
export const Route = createFileRoute("/auth/login")({
  server: { handlers: { GET: ({ request }) => startLogin(request) } },
});
