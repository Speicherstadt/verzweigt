/**
 * Server der E2E-Tests (webServer in playwright.config.ts): startet Forgejo im Container, legt die Testdaten an und
 * startet dann den gebauten Verzweigt-Server (.output) davor, mit Render-Token für Markdown. Erst wenn Verzweigt
 * antwortet, beginnen die Tests; so gibt es keine Reihenfolge zwischen globalSetup und webServer zu beachten.
 */
import { adminToken, renderToken, startForgejo } from "./forgejo.ts";
import { FORGEJO_PORT, VERZWEIGT_PORT } from "./ports.ts";
import { seed } from "./seed.ts";

const url = await startForgejo(FORGEJO_PORT);
await seed({ url, token: await adminToken(url) });
const server = Bun.spawn(["bun", ".output/server/index.mjs"], {
  env: { ...process.env, FORGEJO_URL: url, FORGEJO_RENDER_TOKEN: await renderToken(url), PORT: String(VERZWEIGT_PORT) },
  stdout: "inherit",
  stderr: "inherit",
});
const stop = () => server.kill();
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
process.exitCode = await server.exited;
