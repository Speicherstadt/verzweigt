/**
 * Server der E2E-Tests (webServer in playwright.config.ts): startet Forgejo im Container, legt die Testdaten an und
 * startet dann den gebauten Verzweigt-Server (.output) davor, mit Render-Token für Markdown und Anmeldung über eine
 * OAuth2-App (e2e/oauth.ts); einmal mit dem Standard-Theme und einmal mit THEME=speicherstadt für axe. Playwright
 * wartet auf den Standard-Server, der deshalb zuletzt startet; so gibt es keine Reihenfolge zwischen globalSetup und
 * webServer zu beachten.
 */
import { adminToken, renderToken, startForgejo } from "./forgejo.ts";
import { createOAuthApp } from "./oauth.ts";
import { FORGEJO_PORT, THEMED_PORT, THEMED_URL, VERZWEIGT_PORT, VERZWEIGT_URL } from "./ports.ts";
import { seed } from "./seed.ts";

const url = await startForgejo(FORGEJO_PORT);
const forgejo = { url, token: await adminToken(url) };
await seed(forgejo);
// Anmeldung über Forgejo (OAuth2); beide Server teilen das Secret, damit ein Cookie auf localhost für beide gilt
const oauth = await createOAuthApp(
  forgejo,
  [VERZWEIGT_URL, THEMED_URL].map((base) => `${base}/auth/callback`),
);
const env = {
  ...process.env,
  FORGEJO_URL: url,
  FORGEJO_RENDER_TOKEN: await renderToken(url),
  SESSION_SECRET: "verzweigt-e2e-session-secret-0123456789",
  FORGEJO_OAUTH_CLIENT_ID: oauth.clientId,
  FORGEJO_OAUTH_CLIENT_SECRET: oauth.clientSecret,
};

function start(port: number, publicUrl: string, theme?: string) {
  return Bun.spawn(["bun", ".output/server/index.mjs"], {
    env: { ...env, PORT: String(port), PUBLIC_URL: publicUrl, ...(theme ? { THEME: theme } : {}) },
    stdout: "inherit",
    stderr: "inherit",
  });
}

async function ready(target: string) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (
      await fetch(`${target}/healthz`).then(
        (r) => r.ok,
        () => false,
      )
    )
      return;
    await Bun.sleep(200);
  }
  throw new Error(`${target} antwortet nicht`);
}

const themed = start(THEMED_PORT, THEMED_URL, "speicherstadt");
await ready(THEMED_URL);
const server = start(VERZWEIGT_PORT, VERZWEIGT_URL);
const stop = () => {
  server.kill();
  themed.kill();
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
process.exitCode = await Promise.race([server.exited, themed.exited]);
stop();
