/** Was mehrere Dateien der Website brauchen: Adresse, Repository, Sprache, Beschreibung. */

/** Eigene Adresse über die Repo-Variable DOKU_URL (docs.yml), sonst die Vorgabe */
export const SITE = (process.env.DOKU_URL || "https://speicherstadt.org/verzweigt/").replace(/\/+$/, "");
export const REPO = "https://github.com/Speicherstadt/verzweigt";
export const DESCRIPTION =
  "Verzweigt, a modern open-source web UI for Forgejo and Codeberg: one container in front of any Forgejo instance, built only on the Forgejo API.";
export const LANGUAGES = { en: "English", de: "Deutsch" };
