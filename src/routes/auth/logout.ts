import { createFileRoute } from "@tanstack/react-router";
import { logout } from "~/server/auth/routes.ts";

/** Abmelden per Formular (POST, src/server/auth/routes.ts) */
export const Route = createFileRoute("/auth/logout")({
  server: { handlers: { POST: ({ request }) => logout(request) } },
});
