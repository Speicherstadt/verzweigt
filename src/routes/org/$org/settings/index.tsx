import { createFileRoute, redirect } from "@tanstack/react-router";

/** Bisher gibt es nur Actions; Forgejo zeigt hier das Profil der Organisation (ROADMAP.md, Phase 5) */
export const Route = createFileRoute("/org/$org/settings/")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/org/$org/settings/actions", params });
  },
});
