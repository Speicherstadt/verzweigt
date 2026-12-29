import type { Footer } from "@speicherstadt/docs";
import { REPO } from "./site.ts";

export const footer: Footer = {
  claim: {
    en: "A modern web interface for any Forgejo instance, built only on the Forgejo API.",
    de: "Eine moderne Weboberfläche für jede Forgejo-Instanz, nur über die Forgejo-API gebaut.",
  },
  columns: [
    {
      title: { en: "Project", de: "Projekt" },
      links: [
        { label: { en: "Source code on GitHub", de: "Quellcode auf GitHub" }, href: REPO },
        {
          label: { en: "Image on Docker Hub", de: "Image auf Docker Hub" },
          href: "https://hub.docker.com/r/tristanteu/verzweigt",
        },
      ],
    },
  ],
  legal: {
    text: {
      en: "License AGPL-3.0-only · Verzweigt is not affiliated with Forgejo, Codeberg, Gitea or GitHub.",
      de: "Lizenz AGPL-3.0-only · Verzweigt steht in keiner Verbindung zu Forgejo, Codeberg, Gitea oder GitHub.",
    },
    links: [
      { label: { en: "Imprint", de: "Impressum" }, href: "https://teufel-it.de/de/impressum/" },
      { label: { en: "Privacy", de: "Datenschutz" }, href: "https://speicherstadt.org/datenschutz/" },
    ],
  },
};
