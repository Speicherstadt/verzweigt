/**
 * Erzeugt die Typen des Forgejo-Clients aus der Swagger-Spezifikation einer festen Forgejo-Version.
 *
 * Forgejo liefert Swagger 2.0 unter /swagger.v1.json; dieselbe Datei liegt als Vorlage im Quelltext
 * (templates/swagger/v1_json.tmpl). Das Skript lädt die Vorlage der Version FORGEJO_VERSION, setzt die beiden
 * Platzhalter, wandelt nach OpenAPI 3 (swagger2openapi) und schreibt die Typen mit openapi-typescript nach
 * src/server/forgejo/schema.gen.ts. openapi-typescript braucht die JavaScript-API von TypeScript 5, die TypeScript 7
 * (das Projekt prüft damit) nicht mehr hat; es läuft deshalb über bunx mit eigenem TypeScript 5. Die E2E-Tests starten Forgejo in derselben Version (e2e/forgejo.ts).
 *
 * Aufruf: bun run api:generate
 */
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { convertObj } from "swagger2openapi";
import { FORGEJO_VERSION } from "../e2e/forgejo-version.ts";

const SOURCE = `https://codeberg.org/forgejo/forgejo/raw/tag/v${FORGEJO_VERSION}/templates/swagger/v1_json.tmpl`;
const TYPESCRIPT = "5.9.3";
const OPENAPI_TYPESCRIPT = "7.13.0";
const TARGET = new URL("../src/server/forgejo/schema.gen.ts", import.meta.url);

/** Setzt die Platzhalter der Go-Vorlage wie Forgejo bei einer Instanz ohne Unterpfad */
export function fillTemplate(template: string, version: string): string {
  return template.replace("{{AppSubUrl | JSEscape}}", "").replace("{{AppVer | JSEscape}}", version);
}

async function main() {
  const response = await fetch(SOURCE);
  if (!response.ok) throw new Error(`${SOURCE}: ${response.status}`);
  const swagger = JSON.parse(fillTemplate(await response.text(), FORGEJO_VERSION));
  const { openapi } = await convertObj(swagger, { patch: true, warnOnly: true });
  const dir = await mkdtemp(join(tmpdir(), "verzweigt-api-"));
  const input = join(dir, "openapi.json");
  const output = join(dir, "schema.ts");
  await writeFile(input, JSON.stringify(openapi));
  const generator = Bun.spawnSync(
    [
      "bunx",
      "-p",
      `typescript@${TYPESCRIPT}`,
      "-p",
      `openapi-typescript@${OPENAPI_TYPESCRIPT}`,
      "openapi-typescript",
      input,
      "-o",
      output,
      "--alphabetize",
    ],
    { stdout: "inherit", stderr: "inherit" },
  );
  if (generator.exitCode !== 0) throw new Error("openapi-typescript failed");
  const header = `// Erzeugt von scripts/api-generate.ts aus Forgejo ${FORGEJO_VERSION}. Nicht von Hand ändern.\n\n`;
  await writeFile(TARGET, header + (await readFile(output, "utf8")));
  console.log(`Forgejo ${FORGEJO_VERSION}: ${TARGET.pathname}`);
}

if (import.meta.main) await main();
