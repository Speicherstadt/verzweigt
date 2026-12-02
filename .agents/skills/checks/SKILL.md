---
name: checks
description: Alle Prüfungen von Verzweigt vor einem Push, dieselben wie in der CI (Lint mit checks, Typecheck, Unit, E2E gegen echtes Forgejo im Container). Nutzen vor jedem Push und wenn die CI rot ist.
---

# Prüfungen von Verzweigt

Vor jedem Push alle grün, danach die CI ansehen. Was übersprungen wurde, gehört in die Beschreibung des Pull Requests.

## Einmal einrichten

```sh
bun install
git clone --depth 1 --branch v1 https://github.com/firsttris/workflows .checks-tool
```

`.checks-tool` liefert `checks` aus firsttris/workflows; `CHECKS_TOOL=<pfad>` zeigt auf einen anderen Klon.

## Der Reihe nach

```sh
bun run build       # erzeugt auch src/routeTree.gen.ts und src/paraglide, die Lint und Typecheck brauchen
bun run lint        # Biome (ohne Warnungen) und checks: Dateigröße, Seiten in e2e/accessibility.spec.ts, Texte, Ringe
bun run typecheck
bun run test        # Vitest, reine Funktionen
bun run e2e         # baut und startet Forgejo im Container (Docker nötig), Testdaten per API, dann Playwright
```

- E2E braucht Docker. Der Container `verzweigt-e2e-forgejo` bleibt nach dem Lauf stehen und wird wiederverwendet;
  frisch mit `docker rm -f verzweigt-e2e-forgejo`.
- Mit vorinstalliertem Chromium einer anderen Revision: `CHROMIUM_PATH=/pfad/zu/chrome bun run e2e`.
- Eine neue Seite gehört in `e2e/pages.ts` und damit in die axe-Prüfung, sonst meldet `checks pages` sie.
- Ein neuer Text der Oberfläche steht in `messages/en.json` und `messages/de.json`; Produktnamen bekommen
  `i18n-ignore`.

## Wenn etwas rot ist

- `checks file-size`: Datei über ~400 Zeilen teilen, nicht die Grenze heben.
- axe meldet etwas: an der Ursache beheben (Name, Kontrast, Rolle), nie die Regel abschalten.
- Forgejo startet nicht: `docker logs verzweigt-e2e-forgejo`.
