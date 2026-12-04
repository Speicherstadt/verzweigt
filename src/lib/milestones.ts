/**
 * Meilensteine bearbeiten, gemeinsam für Server und Browser (routers/api/v1/repo/milestone.go). Die Fälligkeit ist im
 * Formular ein Tag (`YYYY-MM-DD`), in der API ein Zeitpunkt.
 */

/** Was das Formular bearbeitet; `due` leer heißt ohne Fälligkeit */
export type MilestoneInput = { title: string; description: string; due: string };

/** Forgejo begrenzt den Titel auf 50 Zeichen (maxlength in templates/repo/issue/milestone_new.tmpl) */
export const MILESTONE_TITLE_MAX = 50;

/**
 * „Keine Fälligkeit“ speichert Forgejo als 31.12.9999 und gibt dann kein `due_on` zurück (CreateMilestone und
 * ToAPIMilestone in services/convert/issue.go). Bearbeiten übergeht einen leeren Zeitpunkt (`!form.Deadline.IsZero()`
 * in EditMilestone); eine Fälligkeit entfernen geht deshalb nur, indem Verzweigt diesen Tag schickt. Mittag UTC liegt
 * in jeder Zeitzone des Servers noch im Jahr 9999.
 */
export const NO_DUE_DATE = "9999-12-31T12:00:00Z";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const isDueDay = (value: string) => DAY.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

/** Der Zeitpunkt für die API: das Ende des Tages in UTC, damit der Tag in keiner Zeitzone davor fällig wird */
export function dueToApi(day: string): string {
  return day ? `${day}T23:59:59Z` : NO_DUE_DATE;
}

/** Der Tag fürs Formular aus `due_on`, in UTC wie dueToApi; leer ohne Fälligkeit */
export function dueFromApi(iso: string): string {
  if (!iso) return "";
  const time = Date.parse(iso);
  return Number.isNaN(time) ? "" : new Date(time).toISOString().slice(0, 10);
}
