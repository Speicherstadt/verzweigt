# Architektur

## Ziel

Verzweigt ist eine Oberfläche für [Forgejo](https://forgejo.org), die schöner und schneller ist als die eingebaute
und als GitHub. Forgejo bleibt das Backend für Git, Benutzer, Rechte, Issues und Pull Requests. Verzweigt speichert
selbst nichts: Es arbeitet nur über die Forgejo-API und läuft vor jeder Forgejo-Instanz, nicht nur vor einer
bestimmten.

## Stack

Nach [`tech-stack.md`](https://github.com/firsttris/workflows/blob/main/tech-stack.md); Abweichungen stehen mit
Grund in [`CLAUDE.md`](CLAUDE.md).

| Bereich | Wahl |
| --- | --- |
| UI | React 19, TanStack Start (SSR) |
| Routen | TanStack Router, dateibasiert unter `src/routes/`, typisierte Links und Parameter |
| Serverdaten | TanStack Query: Caching, Prefetch beim Hover, Hydration der SSR-Daten |
| Lange Listen | TanStack Virtual (Ordner, Commit-Listen, Diffs) |
| Komponenten | shadcn/ui-Stil: eigene Komponenten in `src/components/ui/` auf Radix, Varianten mit `class-variance-authority`, Tailwind CSS 4, `lucide-react` |
| Grenzen | Zod für Konfiguration, Suchparameter und die Antworten, die Verzweigt weiterverarbeitet |
| Sprachen | Paraglide JS, Deutsch und Englisch, Texte in `messages/{de,en}.json` |
| Werkzeuge | Bun, Vite, Biome, TypeScript strict, Vitest, Playwright mit `@axe-core/playwright` |

## Aufbau

```text
Browser ──HTML, JSON──▶ Verzweigt (TanStack Start, Bun) ──REST──▶ Forgejo /api/v1
                          │  Server-Funktionen
                          │  Shiki, Markdown-Sanitizer
                          └─ keine Datenbank
```

- **Der Browser spricht nie direkt mit Forgejo.** Alle Daten holen Server-Funktionen (`src/server/`). Kein CORS,
  Tokens bleiben auf dem Server, und die Antworten lassen sich vor dem Ausliefern verkleinern.
- **Keine eigene Datenbank.** Konfiguration nur über Umgebungsvariablen, beim ersten Zugriff mit Zod geprüft
  (`src/server/config.ts`):

  | Variable | Pflicht | Bedeutung |
  | --- | --- | --- |
  | `FORGEJO_URL` | ja | Basis-URL der Forgejo-Instanz, etwa `https://codeberg.org` |
  | `PUBLIC_URL` | nein | Öffentliche URL von Verzweigt, ab Phase 2 für den OAuth-Redirect; bisher ungenutzt |
  | `SESSION_SECRET` | ab Phase 2 | Schlüssel für das verschlüsselte Sitzungs-Cookie |
  | `FORGEJO_RENDER_TOKEN` | nein | Token nur mit `read:misc` für `POST /markdown`; ohne rendert Verzweigt selbst (marked). Nie im Browser |
  | `THEME` | nein | `neutral` (Standard) oder `speicherstadt` |
  | `FORGEJO_OAUTH_CLIENT_ID`, `FORGEJO_OAUTH_CLIENT_SECRET` | ab Phase 2 | OAuth2-Anwendung in Forgejo |

### API-Client

Generiert, nicht von Hand. `bun run api:generate` (`scripts/api-generate.ts`) lädt die Swagger-2.0-Vorlage
`templates/swagger/v1_json.tmpl` der Version aus `e2e/forgejo-version.ts` von Codeberg, wandelt sie mit
`swagger2openapi` nach OpenAPI 3 und erzeugt mit `openapi-typescript` die Typen in `src/server/forgejo/schema.gen.ts`.
Die erzeugten Typen sind eingecheckt. Aufgerufen wird mit `openapi-fetch` (`src/server/forgejo/client.ts`), sodass
Pfade, Parameter und Antworten typisiert sind. Dieselbe Version startet die E2E-Tests als Container.

### Rendering

- **Markdown** (READMEs, Release-Notizen, später Issues) rendert Forgejo selbst über `POST /markdown` mit
  Repo-Kontext (`mode: gfm`, `context: owner/repo`), damit es aussieht wie in Forgejo, mit denselben Links,
  Erwähnungen und Emojis. Verzweigt säubert das HTML mit `sanitize-html` und einer festen Liste von Tags und
  Attributen, bevor es ausgeliefert wird, und schreibt relative Links und Bilder auf die Rohdateien um, auch in rohem
  HTML. Forgejo (Version in `e2e/forgejo-version.ts`) verlangt für `/markdown` ein Token (`read:misc`); ohne
  `FORGEJO_RENDER_TOKEN` rendert `marked` auf dem Server, mit demselben Sanitizer.
- **Syntax-Highlighting** mit Shiki auf dem Server, Themes für hell und dunkel als CSS-Variablen. Im Browser-Bundle
  steckt nichts davon; der Browser bekommt fertiges HTML. Binärdateien und Dateien über einer Grenze (512 KB oder
  10.000 Zeilen) werden nicht hervorgehoben, sondern als Download angeboten.
- **Diffs** zeigt `@git-diff-view/react` (Split und Unified), vorerst ohne Syntax-Highlighting
  (Bundle-Größe, `CLAUDE.md`, Abweichungen). Große Diffs werden je Datei eingeklappt und erst beim Aufklappen gezeichnet, die
  Dateiliste ist virtualisiert ab 20 Dateien.

### Login (ab Phase 2)

OAuth2 mit Forgejo als Provider. Die Sitzung liegt in einem verschlüsselten Cookie (`httpOnly`, `Secure`,
`SameSite=Lax`) mit dem Forgejo-Token; der Server entschlüsselt es je Anfrage und ruft die API im Namen der Person.
Anonyme Besucher nutzen die öffentliche API.

### Theming

Alle Farben, Radien, Schatten und Schriften sind CSS-Variablen in `src/styles/themes/`. Ein Theme ist eine Datei mit
Tokens für hell und dunkel; Tailwind liest sie über `@theme inline`. Mitgeliefert werden:

- `neutral` (Standard): Zink-Grautöne, schwarzer Akzent, wie shadcn/ui.
- `speicherstadt` als Beispiel: Backstein auf warmem Papier; die Werte stehen in
  `src/styles/themes/speicherstadt.css`, die Regeln in [`DESIGN.md`](DESIGN.md#tokens).

Ausgewählt wird per `THEME`. Hell oder dunkel folgt dem System und lässt sich umschalten (Cookie, damit SSR die
richtige Variante ausliefert).

### Abgrenzung

Was Verzweigt (noch) nicht kann, verlinkt auf dieselbe Seite im Forgejo-UI. Jede Seite hat „In Forgejo öffnen“.
Die Abbildung der Routen auf Forgejo-URLs steht an einer Stelle (`src/lib/forgejo-links.ts`).

### Sicherheit

- Strikte Content-Security-Policy mit Nonce für die Skripte von SSR und Hydration, `default-src 'self'`,
  `frame-ancestors 'none'`, keine Inline-Handler.
- Keine externen Ressourcen: Die Schrift Geist ist selbst gehostet (`@fontsource-variable/geist`), Bilder aus Forgejo
  laufen über `/$owner/$repo/raw/…` von Verzweigt, Avatare über `/api/avatar` (nur Pfade der konfigurierten Instanz).
- Markdown-HTML immer gesäubert, Rohdateien mit `Content-Disposition` und `X-Content-Type-Options: nosniff`, einer CSP mit
  `sandbox`; HTML und andere ausführbare Typen gehen als Text hinaus, SVG als Bild (Skripte darin sperrt die Sandbox).
- Fehlerseiten ohne interne Details: Die Ursache steht im Server-Log, die Seite sagt nur 404, privat oder „Forgejo
  nicht erreichbar“. Drosselt Forgejo (HTTP 429, etwa die Suche auf Codeberg), zeigt die Seite das; die Repo-Liste
  eines Owners fällt dann auf `/users/{owner}/repos` zurück.

### Betrieb

- Docker-Image `tristanteu/verzweigt` für amd64 und arm64, gebaut mit dem gemeinsamen Docker-Release aus
  `firsttris/workflows`. Laufzeit-Image `oven/bun:…-distroless` mit dem gebauten Server, ohne Build-Werkzeuge und
  Shell, als `nonroot`; `/healthz` für den Healthcheck.
- `deploy/compose.yml` und `deploy/verzweigt.container` (Podman-Quadlet) als Beispiele.

## Verzeichnisse

```text
src/
  routes/           Seiten (TanStack Router, dateibasiert)
  components/ui/    Grundbausteine im shadcn/ui-Stil
  components/       Bausteine der Seiten (Dateiliste, Code, Diff, Palette, Seitenleiste)
  lib/              reine Funktionen: Routen-Parser, Formatierer, Links
  queries/          queryOptions für Loader und Komponenten (TanStack Query)
  server/           Server-Funktionen, Konfiguration, Forgejo-Client, Markdown, Highlighting
  styles/themes/    Themes als CSS-Variablen
messages/           Texte de und en (Paraglide)
scripts/            api:generate und Hilfsskripte
e2e/                Playwright gegen ein echtes Forgejo im Container, mit Testdaten aus der API
deploy/             compose.yml und Podman-Quadlet
```

## Tests

- **Vitest** für die reinen Funktionen: Routen-Parser (`ref` und Pfad aus dem Splat), Zeilenbereiche (`#L10-L20`),
  Formatierer, Links nach Forgejo, Content-Types der Rohdateien, CSP, Sanitizer.
- **Playwright** gegen ein echtes Forgejo im Container mit Testdaten aus der API (Ordner, Markdown, Code, Binärdatei,
  Branches, Tags, Releases mit Anhang, ein großer Diff, ein Mirror), keine Mocks; Ablauf in
  [Entwicklung](docs/entwicklung.md#prüfungen). Jede Seite läuft hell und dunkel durch axe.
- **Screenshots** der Hauptseiten hell und dunkel entstehen gegen dieselben Testdaten in `e2e/screenshots.spec.ts` (`bun run screenshots`) und landen in
  `docs/screenshots/`; in der CI über **Actions → Update screenshots**.
