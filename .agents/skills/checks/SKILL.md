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
bun install --frozen-lockfile --cwd .checks-tool
```

`.checks-tool` liefert `checks` aus firsttris/workflows; `CHECKS_TOOL=<pfad>` zeigt auf einen anderen Klon.

## Der Reihe nach

```sh
bun run build       # erzeugt auch src/routeTree.gen.ts und src/paraglide, die Lint und Typecheck brauchen
bun run lint        # Biome (ohne Warnungen) und checks: Dateigröße, Seiten in e2e/accessibility.spec.ts, Texte, Ringe, let
bun run typecheck
bun run test        # Vitest, reine Funktionen
bun run e2e         # baut und startet Forgejo im Container (Docker nötig), Testdaten per API, dann Playwright
```

- E2E und `bun scripts/dev-forgejo.ts` teilen sich den Container `verzweigt-e2e-forgejo` (Port 3001, Docker nötig);
  nicht entfernen, solange jemand damit entwickelt. Läuft auf Port 3100 schon etwas, `VERZWEIGT_PORT=<frei> bun run e2e`,
  sonst testet Playwright den fremden Server mit. Ein zweites Forgejo parallel ist nicht vorgesehen.
- Mit vorinstalliertem Chromium einer anderen Revision: `CHROMIUM_PATH=/pfad/zu/chrome bun run e2e`.
- Eine neue Seite gehört in `e2e/pages.ts` (axe hell und dunkel) und ihr Pfad in den Kommentar von
  `e2e/accessibility.spec.ts`; nur diese Datei liest `checks pages`, Splat-Routen mit `${splat}`.
- Ein neuer Text der Oberfläche steht in `messages/en.json` und `messages/de.json`; Produktnamen bekommen
  `i18n-ignore`.

## Wenn etwas rot ist

- `checks file-size`: Datei über ~400 Zeilen teilen, nicht die Grenze heben.
- `checks let`: den Wert aus einer Funktion holen oder mit `const` berechnen (`docs/entwicklung.md`, Konventionen),
  nicht in `.checks/let.txt` eintragen; nach dem Umbau alter Stellen `bun scripts/checks.ts let --clean`.
- axe meldet etwas: an der Ursache beheben (Name, Kontrast, Rolle), nie die Regel abschalten.
- Forgejo startet nicht: `docker logs verzweigt-e2e-forgejo`.
