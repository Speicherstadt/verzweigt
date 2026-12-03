/**
 * Formatierer für Zahlen, Größen und Zeiten in der Sprache der Oberfläche. Reine Funktionen: die Sprache und „jetzt“
 * kommen als Argument, damit Server und Browser dasselbe Ergebnis rechnen und die Tests feste Werte haben.
 */

const UNITS = ["B", "KB", "MB", "GB", "TB"] as const;

/** Bytes in der größten passenden Einheit (Basis 1024), etwa „1,5 MB“ */
export function formatBytes(bytes: number, locale: string): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "–";
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  const digits = unit === 0 || value >= 10 ? 0 : 1;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value)} ${UNITS[unit]}`;
}

/** Kompakte Zahl, etwa 1,2 Tsd. oder 1.2K */
export function formatCount(count: number, locale: string): string {
  return new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(count);
}

const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

/** Relative Zeit wie „vor 3 Stunden“ oder „3 hours ago“ */
export function formatRelative(iso: string | undefined, now: Date, locale: string): string {
  if (!iso) return "–";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "–";
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  for (const [unit, size] of STEPS) {
    if (Math.abs(seconds) >= size) return format.format(Math.trunc(seconds / size), unit);
  }
  return format.format(0, "minute");
}

/** Datum ohne Uhrzeit, etwa „2. Dez. 2026“ */
export function formatDate(iso: string | undefined, locale: string): string {
  if (!iso) return "–";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "–";
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

/** Tag im Format YYYY-MM-DD (UTC), zum Gruppieren von Commits */
export function dayKey(iso: string | undefined): string {
  return iso ? new Date(iso).toISOString().slice(0, 10) : "";
}

/** Kurze SHA wie im Forgejo-UI */
export function shortSha(sha: string | undefined): string {
  return (sha ?? "").slice(0, 7);
}

/** Erste Zeile einer Commit-Nachricht */
export function commitTitle(message: string | undefined): string {
  return (message ?? "").split("\n", 1)[0]?.trim() ?? "";
}

/** Rest der Commit-Nachricht nach der ersten Zeile, ohne Leerzeilen am Rand */
export function commitBody(message: string | undefined): string {
  return (message ?? "").split("\n").slice(1).join("\n").trim();
}

/** Initialen für Avatare ohne Bild, höchstens zwei Buchstaben */
export function initials(name: string | undefined): string {
  const parts = (name ?? "").split(/[\s._-]+/).filter(Boolean);
  const letters = parts.length > 1 ? `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}` : (parts[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

/** Dauer kurz wie in Forgejo und GitHub, etwa „45s“, „3m 5s“ oder „1h 2m“; unter einer Sekunde „0s“ */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "–";
  const seconds = Math.floor(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}

/** Millisekunden zwischen zwei Zeitpunkten; ohne Ende bis `now` (läuft noch), ohne Beginn 0 */
export function elapsedMs(startedAt: string, stoppedAt: string, now: Date): number {
  if (!startedAt) return 0;
  const start = new Date(startedAt).getTime();
  const end = stoppedAt ? new Date(stoppedAt).getTime() : now.getTime();
  return Number.isFinite(start) && Number.isFinite(end) ? Math.max(0, end - start) : 0;
}
