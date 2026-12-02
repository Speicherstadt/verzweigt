/**
 * Startet für die Entwicklung dasselbe Forgejo mit denselben Testdaten wie die E2E-Tests und gibt die Variablen für
 * bun run dev aus. Aufruf: bun scripts/dev-forgejo.ts
 */
import { adminToken, renderToken, startForgejo } from "../e2e/forgejo.ts";
import { FORGEJO_PORT } from "../e2e/ports.ts";
import { seed } from "../e2e/seed.ts";

const url = await startForgejo(FORGEJO_PORT);
await seed({ url, token: await adminToken(url) });
console.log(`FORGEJO_URL=${url} FORGEJO_RENDER_TOKEN=${await renderToken(url)} bun run dev`);
