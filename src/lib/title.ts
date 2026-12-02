/** Seitentitel „Teil · Teil · Verzweigt“; leere Teile fallen weg, damit eine 404 nicht „ · Verzweigt“ heißt */
export function pageTitle(...parts: (string | undefined)[]): { meta: { title: string }[] } {
  const filled = parts.filter((part): part is string => Boolean(part));
  return { meta: [{ title: [...filled, "Verzweigt"].join(" · ") }] };
}
