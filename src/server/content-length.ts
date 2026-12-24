/**
 * Übernimmt die Länge einer weitergereichten Datei, aber nur, wenn der Server sie ungepackt schickt: fetch entpackt
 * gzip, `content-length` nennt dann die gepackte Länge. Zu kurz angegeben, stünde der Rest der Datei nach dem Ende
 * der Antwort auf der Verbindung und läse sich dort wie die nächste.
 */
export function copyLength(from: Headers, to: Headers): void {
  const length = from.get("content-length");
  if (length && !from.has("content-encoding")) to.set("content-length", length);
}
