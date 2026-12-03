import type { QueryClient } from "@tanstack/react-query";
import { notFound, redirect } from "@tanstack/react-router";
import { appInfoQuery, orgRoleQuery, viewerQuery } from "./index.ts";

/**
 * Für Seiten nur mit Anmeldung: ohne Sitzung zur Anmeldung und danach zurück; ist die Anmeldung nicht eingerichtet,
 * gibt es die Seite nicht (/auth/login wäre selbst 404).
 */
export async function requireViewer(queryClient: QueryClient, href: string): Promise<void> {
  const [viewer, app] = await Promise.all([
    queryClient.ensureQueryData(viewerQuery()),
    queryClient.ensureQueryData(appInfoQuery()),
  ]);
  if (viewer) return;
  if (!app.loginEnabled) throw notFound();
  throw redirect({ href: `/auth/login?redirect=${encodeURIComponent(href)}`, reloadDocument: true });
}

/** Für Seiten nur für Owner einer Organisation (Profil, Actions): Mitglieder bekommen wie in Forgejo 404 */
export async function requireOrgOwner(queryClient: QueryClient, org: string): Promise<void> {
  if ((await queryClient.ensureQueryData(orgRoleQuery(org))) !== "owner") throw notFound();
}
