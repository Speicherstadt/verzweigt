import type { LogLine, LogSegment } from "../lib/action-types.ts";

/**
 * Macht aus dem Text-Log eines Jobs (GET /actions/jobs/{id}/logs, actions_service.OpenJobLogReader) Zeilen für die
 * Oberfläche. Das Log ist reiner Text aus dem Runner und damit aus dem Repo: Es wird nie als HTML ausgegeben, nur als
 * Text in Spans. ANSI-Farben werden zu Tokens der Themes, alle anderen Steuerzeichen fallen weg.
 */

/** So viele Bytes vom Ende des Logs holt Verzweigt (Range); längere Logs zeigt Forgejo ganz */
export const LOG_TAIL_BYTES = 1024 * 1024;

/** Höchstens so viele Zeilen vom Ende */
export const LOG_MAX_LINES = 20_000;

/** Jede Zeile beginnt mit dem Zeitpunkt des Runners (RFC 3339 mit Nanosekunden) und einem Leerzeichen */
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}) ?/;

// CSI (ESC [ … Buchstabe, darunter SGR mit m), OSC (ESC ] … BEL), Zeichensatz (ESC ( B, aus tput sgr0),
// sonst ESC und ein Zeichen
// biome-ignore lint/suspicious/noControlCharactersInRegex: ANSI-Sequenzen beginnen mit ESC
const ESCAPE = /\x1b(?:\[([0-9;?]*)([@-~])|\][^\x07\x1b]*(?:\x07|\x1b\\)|[()*+].|[@-Z\\-_])/g;

// biome-ignore lint/suspicious/noControlCharactersInRegex: übrige Steuerzeichen außer Tab
const CONTROL = /[\x00-\x08\x0b-\x1f\x7f]/g;

type Style = { tone?: LogSegment["tone"]; bold?: boolean };

const TONES: Record<number, LogSegment["tone"]> = {
  31: "deleted",
  91: "deleted",
  32: "added",
  92: "added",
  33: "warning",
  93: "warning",
  90: "muted",
};

/** Wendet die Parameter einer SGR-Sequenz (ESC [ … m) auf den Stil an */
export function applySgr(style: Style, params: string): Style {
  const codes = params === "" ? [0] : params.split(";").map((code) => Number(code) || 0);
  let next: Style = { ...style };
  for (let index = 0; index < codes.length; index++) {
    const code = codes[index] ?? 0;
    if (code === 0) next = {};
    else if (code === 1) next.bold = true;
    else if (code === 22) delete next.bold;
    else if (code === 39) delete next.tone;
    else if (code === 38 || code === 48) {
      // 256 Farben (5;n) oder RGB (2;r;g;b): ohne passendes Token, die Argumente überspringen
      index += codes[index + 1] === 5 ? 2 : codes[index + 1] === 2 ? 4 : 0;
      if (code === 38) delete next.tone;
    } else if ((code >= 30 && code <= 37) || (code >= 90 && code <= 97)) {
      const tone = TONES[code];
      if (tone) next.tone = tone;
      else delete next.tone;
    }
  }
  return next;
}

function pushSegment(segments: LogSegment[], text: string, style: Style) {
  const clean = text.replace(CONTROL, "");
  if (!clean) return;
  const last = segments.at(-1);
  if (last && last.tone === style.tone && last.bold === style.bold) {
    last.text += clean;
    return;
  }
  segments.push({ text: clean, ...(style.tone ? { tone: style.tone } : {}), ...(style.bold ? { bold: true } : {}) });
}

/** Eine Zeile ohne Zeitpunkt in Stücke gleichen Stils; der Stil läuft über das Zeilenende weiter wie im Terminal */
export function parseLine(raw: string, style: Style = {}): { line: LogLine; style: Style } {
  // Fortschrittsanzeigen überschreiben die Zeile mit \r; sichtbar bleibt der letzte Stand
  const withoutTime = raw.replace(TIMESTAMP, "");
  const visible = withoutTime.includes("\r")
    ? (withoutTime.split("\r").findLast((part) => part.length > 0) ?? "")
    : withoutTime;
  const segments: LogSegment[] = [];
  let current = style;
  let position = 0;
  for (const match of visible.matchAll(ESCAPE)) {
    pushSegment(segments, visible.slice(position, match.index), current);
    if (match[2] === "m") current = applySgr(current, match[1] ?? "");
    position = match.index + match[0].length;
  }
  pushSegment(segments, visible.slice(position), current);
  return { line: { segments }, style: current };
}

/**
 * Das ganze Log als Zeilen. `partial`: Der Text beginnt mitten im Log (Range); die erste, angeschnittene Zeile fällt
 * weg. Sind es mehr als LOG_MAX_LINES Zeilen, bleiben die letzten.
 */
export function parseLog(text: string, partial = false): { lines: LogLine[]; truncated: boolean } {
  const raw = text.split("\n");
  if (raw.at(-1) === "") raw.pop();
  if (partial) raw.shift();
  const truncated = partial || raw.length > LOG_MAX_LINES;
  const kept = raw.length > LOG_MAX_LINES ? raw.slice(-LOG_MAX_LINES) : raw;
  let style: Style = {};
  const lines = kept.map((entry) => {
    const parsed = parseLine(entry, style);
    style = parsed.style;
    return parsed.line;
  });
  return { lines, truncated };
}
