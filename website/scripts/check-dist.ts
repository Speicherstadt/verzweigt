/**
 * Prüft die gebaute Website; was geprüft wird, steht in @speicherstadt/docs/check: Links und Anker, Angaben für
 * Suchmaschinen, stehengebliebenes Markdown, das Datum unter jeder Seite, keine fremden Schriften. Hier nur, was
 * Verzweigt eigen ist.
 */
import { join } from "node:path";
import { runCheck } from "@speicherstadt/docs/check";
import { LANGUAGES, SITE } from "../src/site.ts";

await runCheck(join(import.meta.dirname, "../dist"), {
  site: SITE,
  languages: Object.keys(LANGUAGES),
  picturesPerLanguage: true,
  everywhere: ["teufel-it.de/de/impressum/", "speicherstadt.org/datenschutz/"],
  required: [
    ["de/index.html", `hreflang="en" href="${SITE}/"`],
    ["de/overview.html", `hreflang="en" href="${SITE}/overview.html"`],
  ],
});
