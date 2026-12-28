import type { MovedAnchors } from "@speicherstadt/docs";

/** Abschnitte, die auf andere Seiten umgezogen sind: Alte Links landen weiter richtig (check:dist prüft die Ziele). */
export const movedAnchors: MovedAnchors = {
  index: {
    "what-it-does-today": "features#features",
    "how-it-works": "overview#how-it-works",
    verzweigt: "index#verzweigt-a-modern-web-ui-for-forgejo",
  },
};
