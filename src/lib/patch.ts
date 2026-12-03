import { parseFile } from "./diff.ts";

/**
 * Patches in Stücken: Eine aufgeklappte Datei zeichnet erst CHUNK_LINES Zeilen, der Rest kommt auf Wunsch.
 * @git-diff-view/react 0.1.8 zeichnet jede Zeile (DiffUnifiedView, DiffSplitView), virtualisiert also nicht selbst.
 */

export const CHUNK_LINES = 1000;

const HUNK = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)$/;

/** Zeile im Abschnitt, die die Ansicht als eigene Zeile zeichnet (nicht Kopf, nicht „\ No newline“) */
const isBodyLine = (line: string) => line[0] === " " || line[0] === "+" || line[0] === "-";

/**
 * Der Anfang eines Patches mit höchstens `limit` Zeilen in Abschnitten; der angeschnittene Abschnitt bekommt einen Kopf
 * mit den Zahlen der übrigen Zeilen, damit die Ansicht ihn richtig liest. `total` zählt alle Zeilen.
 */
export function patchHead(patch: string, limit: number): { patch: string; shown: number; total: number } {
  const lines = patch.split("\n");
  const kept: string[] = [];
  let hunkAt = -1;
  let oldCount = 0;
  let newCount = 0;
  let shown = 0;
  let total = 0;
  const closeHunk = () => {
    const header = HUNK.exec(kept[hunkAt] ?? "");
    if (header) kept[hunkAt] = `@@ -${header[1]},${oldCount} +${header[2]},${newCount} @@${header[3]}`;
  };
  for (const line of lines) {
    const body = hunkAt >= 0 && isBodyLine(line);
    if (body) total++;
    if (shown >= limit) continue;
    if (HUNK.test(line)) {
      hunkAt = kept.length;
      oldCount = 0;
      newCount = 0;
    } else if (body) {
      shown++;
      if (line[0] !== "+") oldCount++;
      if (line[0] !== "-") newCount++;
    }
    kept.push(line);
    if (shown === limit) closeHunk();
  }
  return { patch: kept.join("\n"), shown, total };
}

/** Text, der über eine Grenze hinaus nicht gelesen wird; null, wenn er größer ist */
export async function readCapped(lines: AsyncIterable<string>, maxBytes: number): Promise<string | null> {
  const kept: string[] = [];
  let size = 0;
  for await (const line of lines) {
    size += line.length + 1;
    if (size > maxBytes) return null;
    kept.push(line);
  }
  return kept.join("\n");
}

/**
 * Der Patch einer Datei aus einem ganzen Diff, Zeile für Zeile gelesen: gesucht wird über den neuen Namen im Kopf
 * (parseFile), danach endet das Lesen. Andere Dateien bleiben nicht im Speicher. null, wenn die Datei fehlt oder ihr
 * Patch größer als `maxBytes` ist.
 */
export async function pickFilePatch(
  lines: AsyncIterable<string>,
  newName: string,
  maxBytes: number,
): Promise<string | null> {
  let section: string[] | null = null;
  let matched = false;
  let size = 0;
  for await (const line of lines) {
    if (line.startsWith("diff --git ")) {
      // Dateien ohne Abschnitt (Binärdatei, nur umbenannt) enden mit dem Kopf
      if (section && (matched || parseFile(section).newName === newName)) {
        matched = true;
        break;
      }
      section = [line];
      size = line.length;
      continue;
    }
    if (!section) continue;
    // Bis zum ersten Abschnitt steht nur der Kopf; dort fällt die Entscheidung über den Namen
    if (!matched && line.startsWith("@@")) {
      if (parseFile(section).newName !== newName) {
        section = null;
        continue;
      }
      matched = true;
    }
    size += line.length + 1;
    if (size > maxBytes) return null;
    section.push(line);
  }
  if (!section || (!matched && parseFile(section).newName !== newName)) return null;
  while (section.length > 1 && section.at(-1) === "") section.pop();
  return section.join("\n");
}
