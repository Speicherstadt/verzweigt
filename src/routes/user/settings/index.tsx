import { createFileRoute, redirect } from "@tanstack/react-router";

/** Bisher gibt es nur Actions; Forgejo zeigt hier das Profil (ROADMAP.md, Phase 6) */
export const Route = createFileRoute("/user/settings/")({
  beforeLoad: () => {
    throw redirect({ to: "/user/settings/actions" });
  },
});
