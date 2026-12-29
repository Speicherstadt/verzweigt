// docs/ als Website unter https://speicherstadt.org/verzweigt/ (oder DOKU_URL); das meiste kommt aus
// @speicherstadt/docs (Speicherstadt/bausteine). .github/workflows/docs.yml veröffentlicht sie.
import { docsConfig } from "@speicherstadt/docs";
import { defineConfig } from "astro/config";
import { version } from "../package.json";
import { footer } from "./src/footer.ts";
import { movedAnchors } from "./src/moved-anchors.ts";
import { nav } from "./src/nav.ts";
import { DESCRIPTION, LANGUAGES, REPO, SITE } from "./src/site.ts";
import { symbols } from "./src/symbols.ts";

export default defineConfig(
  docsConfig({
    site: SITE,
    title: "Verzweigt",
    description: DESCRIPTION,
    languages: LANGUAGES,
    // Wie die Anker bisher gebaut wurden: Umlaute bleiben, wie auf GitHub
    anchors: "unicode",
    // Die Linkfarben der bisherigen Website
    accent: { light: "#4051b5", dark: "#5e8bde" },
    version,
    repo: REPO,
    nav,
    movedAnchors,
    symbols,
    footer,
    files: ["assets/logo.svg", "screenshots/**/*.png"],
    pictures: "screenshots/**/*.png",
    previewImage: { en: "screenshots/repo-light.png", de: "screenshots/de/repo-light.png" },
    starlight: { logo: { src: "../docs/assets/logo.svg" } },
  }),
);
