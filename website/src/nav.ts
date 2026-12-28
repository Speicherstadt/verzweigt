import type { Nav } from "@speicherstadt/docs";

/** Das Menü: Datei ohne .md und ihr Name, zugleich Titel einer Seite ohne eigenes `title:`. Neue Seiten hier ergänzen. */
export const nav: Nav = [
  ["index", "Home"],
  ["overview", "Documentation"],
  ["features", "Features"],
  {
    label: "Set up and run",
    items: [
      ["installation", "Installation"],
      ["configuration", "Configuration"],
      ["themes", "Themes"],
      ["security", "Security"],
    ],
  },
  {
    label: "Contributing",
    items: [
      ["entwicklung", "Development (German)"],
      ["mitwirken", "Contributing (German)"],
    ],
  },
];
