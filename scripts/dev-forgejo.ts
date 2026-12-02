/**
 * Startet für die Entwicklung dasselbe Forgejo mit denselben Testdaten wie die E2E-Tests und gibt FORGEJO_URL aus.
 * Aufruf: bun scripts/dev-forgejo.ts, dann FORGEJO_URL=http://localhost:3001 bun run dev
 */
import { adminToken, startForgejo } from "../e2e/forgejo.ts";
import { seed } from "../e2e/seed.ts";

const port = Number(process.env.FORGEJO_PORT ?? 3001);
const url = await startForgejo(port);
const token = await adminToken(url);
await seed({ url, token });
console.log(`FORGEJO_URL=${url}`);
