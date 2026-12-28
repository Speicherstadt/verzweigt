import type { Footer } from "@speicherstadt/docs";
import { REPO } from "./site.ts";

export const footer: Footer = {
  claim: "A modern web interface for any Forgejo instance, built only on the Forgejo API.",
  columns: [
    {
      title: "Project",
      links: [
        { label: "Source code on GitHub", href: REPO },
        { label: "Image on Docker Hub", href: "https://hub.docker.com/r/tristanteu/verzweigt" },
      ],
    },
  ],
  legal: {
    text: "License AGPL-3.0-only · Verzweigt is not affiliated with Forgejo, Codeberg, Gitea or GitHub.",
    links: [
      { label: "Imprint", href: "https://teufel-it.de/de/impressum/" },
      { label: "Privacy", href: "https://speicherstadt.org/datenschutz/" },
    ],
  },
};
