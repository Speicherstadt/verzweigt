import type { Nav } from "@speicherstadt/docs";

/** Das Menü: Datei ohne .md, englischer und deutscher Name, zugleich Titel einer Seite ohne eigenes `title:`. Neue Seiten hier ergänzen. */
export const nav: Nav = [
  ["index", "Home", "Start"],
  ["overview", "Documentation", "Dokumentation"],
  ["features", "Features", "Funktionen"],
  {
    label: ["Set up and run", "Einrichten und betreiben"],
    items: [
      ["installation", "Installation", "Installation"],
      ["configuration", "Configuration", "Konfiguration"],
      ["themes", "Themes", "Themes"],
      ["security", "Security", "Sicherheit"],
    ],
  },
  {
    label: ["Contributing", "Mitwirken"],
    items: [
      ["entwicklung", "Development (German)", "Entwicklung"],
      ["mitwirken", "Contributing (German)", "Mitwirken"],
    ],
  },
];
