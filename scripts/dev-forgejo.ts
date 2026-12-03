/**
 * Startet für die Entwicklung dasselbe Forgejo mit denselben Testdaten und demselben Runner wie die E2E-Tests, legt
 * eine OAuth2-App für http://localhost:3000 an und gibt die Variablen für bun run dev aus. Aufruf:
 * bun scripts/dev-forgejo.ts
 */
import { adminToken, renderToken, startForgejo } from "../e2e/forgejo.ts";
import { createOAuthApp } from "../e2e/oauth.ts";
import { FORGEJO_PORT } from "../e2e/ports.ts";
import { startRunner } from "../e2e/runner.ts";
import { SEED, seed } from "../e2e/seed.ts";
import { ACTIONS } from "../e2e/seed-actions.ts";

const DEV_URL = "http://localhost:3000";

const url = await startForgejo(FORGEJO_PORT);
const forgejo = { url, token: await adminToken(url) };
await seed(forgejo);
await startRunner(forgejo, SEED.org, ACTIONS.repo);
const oauth = await createOAuthApp(forgejo, [`${DEV_URL}/auth/callback`], "verzweigt-dev");
const env = {
  FORGEJO_URL: url,
  FORGEJO_RENDER_TOKEN: await renderToken(url),
  PUBLIC_URL: DEV_URL,
  SESSION_SECRET: crypto.randomUUID() + crypto.randomUUID(),
  FORGEJO_OAUTH_CLIENT_ID: oauth.clientId,
  FORGEJO_OAUTH_CLIENT_SECRET: oauth.clientSecret,
};
console.log(
  `${Object.entries(env)
    .map(([name, value]) => `${name}=${value}`)
    .join(" ")} bun run dev`,
);
