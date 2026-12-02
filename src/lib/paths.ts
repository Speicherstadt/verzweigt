/**
 * Reine Funktionen rund um Refs und Pfade in den URLs von Verzweigt.
 *
 * Ein Branch darf Schrägstriche enthalten („feature/login“), deshalb steht in /tree/…, /blob/… und /commits/… der Ref
 * und der Pfad in einem Splat. Welche Aufteilung gilt, entscheidet erst die Frage an Forgejo, ob es den Ref gibt;
 * refCandidates liefert die Reihenfolge, in der gefragt wird.
 */

export type RefKind = "branch" | "tag" | "commit";
export type ResolvedRef = { ref: string; kind: RefKind; path: string };

/** Zerlegt einen Splat in Segmente, ohne leere (doppelte oder abschließende Schrägstriche) */
export function splitSplat(splat: string | undefined): string[] {
  return (splat ?? "").split("/").filter((segment) => segment.length > 0);
}

/**
 * Mögliche Aufteilungen in Ref und Pfad, kürzester Ref zuerst: „feature/login/src/a.ts“ ergibt
 * feature | login/src/a.ts, feature/login | src/a.ts, … Der kürzeste zuerst, weil fast alle Refs ein Segment haben.
 */
export function refCandidates(splat: string | undefined): { ref: string; path: string }[] {
  const segments = splitSplat(splat);
  return segments.map((_, index) => ({
    ref: segments.slice(0, index + 1).join("/"),
    path: segments.slice(index + 1).join("/"),
  }));
}

/** Eine vollständige oder abgekürzte Commit-SHA (SHA-1 oder SHA-256) */
export function looksLikeSha(value: string): boolean {
  return /^[0-9a-f]{7,64}$/i.test(value);
}

/** Pfad ohne führende und doppelte Schrägstriche */
export function normalizePath(path: string): string {
  return splitSplat(path).join("/");
}

/** Elternordner eines Pfads, "" für die Wurzel */
export function parentPath(path: string): string {
  const segments = splitSplat(path);
  return segments.slice(0, -1).join("/");
}

/** Brotkrumen: jedes Segment mit dem Pfad bis dahin */
export function breadcrumbs(path: string): { name: string; path: string }[] {
  const segments = splitSplat(path);
  return segments.map((name, index) => ({ name, path: segments.slice(0, index + 1).join("/") }));
}

/** Kodiert die Segmente eines Pfads für eine URL, die Schrägstriche bleiben */
export function encodePath(path: string): string {
  return splitSplat(path).map(encodeURIComponent).join("/");
}

/**
 * Ob ein URL-Pfad ein Segment „.“ oder „..“ enthält, auch kodiert („%2e“). fetch löst solche Segmente auf, bevor die
 * Anfrage Forgejo erreicht; ein Pfad aus der URL (raw/main/..%2F..) käme so aus dem Repo heraus. Git kennt keine
 * Pfade mit diesen Segmenten.
 */
export function hasDotSegment(path: string): boolean {
  return path.split("/").some((segment) => /^(\.|%2e){1,2}$/i.test(segment));
}

/** Splat aus Ref und Pfad für Links */
export function joinSplat(ref: string, path = ""): string {
  return [ref, ...splitSplat(path)].join("/");
}

export type LineRange = { start: number; end: number };

/** Liest #L10 oder #L10-L20 (auch #L20-L10) aus dem Hash; ungültig ergibt undefined */
export function parseLineRange(hash: string): LineRange | undefined {
  const match = /^#?L(\d+)(?:-L?(\d+))?$/.exec(hash.trim());
  if (!match) return undefined;
  const a = Number(match[1]);
  const b = match[2] ? Number(match[2]) : a;
  if (a < 1 || b < 1) return undefined;
  return { start: Math.min(a, b), end: Math.max(a, b) };
}

/** Hash für einen Bereich: #L10 oder #L10-L20 */
export function formatLineRange(range: LineRange): string {
  return range.start === range.end ? `#L${range.start}` : `#L${range.start}-L${range.end}`;
}

/** Neuer Bereich nach einem Klick auf eine Zeilennummer, mit Umschalt erweitert */
export function selectLine(current: LineRange | undefined, line: number, extend: boolean): LineRange {
  if (!extend || !current) return { start: line, end: line };
  return { start: Math.min(current.start, line), end: Math.max(current.end, line) };
}
