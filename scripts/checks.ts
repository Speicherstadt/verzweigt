/**
 * Startet die Prüfungen aus firsttris/workflows (checks: Dateigröße, Seiten in der axe-Spec, Texte, Ringe, let) aus einem
 * flachen Klon in .checks-tool, statt sie als Abhängigkeit zu installieren: Das Paket kommt von GitHub, und nicht
 * jede Umgebung kann es laden (CLAUDE.md, Abweichungen). Einmal: git clone --depth 1 --branch v1
 * https://github.com/firsttris/workflows .checks-tool
 */
import { existsSync } from "node:fs";

const cli = `${process.env.CHECKS_TOOL ?? ".checks-tool"}/checks/cli.ts`;
if (!existsSync(cli)) {
  console.error(`${cli} fehlt: git clone --depth 1 --branch v1 https://github.com/firsttris/workflows .checks-tool`);
  process.exit(1);
}
const run = Bun.spawnSync(["bun", cli, ...process.argv.slice(2)], { stdout: "inherit", stderr: "inherit" });
process.exit(run.exitCode ?? 1);
