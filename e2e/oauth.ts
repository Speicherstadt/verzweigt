/**
 * OAuth2-Anwendung für die Anmeldung in den E2E-Tests, angelegt mit dem Token des Administrators. Bei jedem Start neu,
 * damit das Secret bekannt ist; ältere Anwendungen gleichen Namens aus früheren Läufen werden vorher gelöscht.
 */
import type { Forgejo } from "./forgejo.ts";

export type OAuthApp = { clientId: string; clientSecret: string };

export async function createOAuthApp(
  { url, token }: Forgejo,
  redirectUris: string[],
  name = "verzweigt-e2e",
): Promise<OAuthApp> {
  const headers = { Authorization: `token ${token}`, "Content-Type": "application/json" };
  const existing = (await fetch(`${url}/api/v1/user/applications/oauth2?limit=50`, { headers }).then((r) =>
    r.json(),
  )) as { id: number; name: string }[];
  for (const app of existing.filter((a) => a.name === name)) {
    await fetch(`${url}/api/v1/user/applications/oauth2/${app.id}`, { method: "DELETE", headers });
  }
  const response = await fetch(`${url}/api/v1/user/applications/oauth2`, {
    method: "POST",
    headers,
    body: JSON.stringify({ name, redirect_uris: redirectUris, confidential_client: true }),
  });
  if (!response.ok) throw new Error(`OAuth2-App: ${response.status} ${await response.text()}`);
  const app = (await response.json()) as { client_id: string; client_secret: string };
  return { clientId: app.client_id, clientSecret: app.client_secret };
}
