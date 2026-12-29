---
title: "Entwicklung: Start, Prüfungen, Release"
description: >-
  Verzweigt entwickeln: Voraussetzungen, Start mit Forgejo und Testdaten, Prüfungen, API-Client, Konventionen,
  Doku-Website und Release (auf Deutsch).
---

# Entwicklung

Wie die Teile zusammenspielen, steht in
[`ARCHITECTURE.md`](https://github.com/Speicherstadt/verzweigt/blob/main/ARCHITECTURE.md), der Ablauf eines Beitrags in [`mitwirken.md`](mitwirken.md).

## Voraussetzungen

Bun (Version in `package.json`, `packageManager`) und Docker oder Podman mit Docker-kompatiblem Befehl für die E2E-Tests.

```sh
bun install
git clone --depth 1 --branch v1 https://github.com/firsttris/workflows .checks-tool
bun install --frozen-lockfile --cwd .checks-tool
```

## Starten

Gegen eine vorhandene Instanz:

```sh
FORGEJO_URL=https://codeberg.org bun run dev
```

Gegen ein lokales Forgejo mit denselben Testdaten wie die E2E-Tests (Organisation `acme`, Benutzerin `alice`, Repos
mit großen Ordnern, Branches, Tags, Releases, Mirror, Issues mit Labels und Meilensteinen, Pull Requests, Workflows
mit einem Runner für Actions):

```sh
bun scripts/dev-forgejo.ts
```

Das Skript legt eine OAuth2-App an und gibt den Befehl für `bun run dev` mit allen Variablen aus, auch denen für die
Anmeldung. Verzweigt läuft dann auf <http://localhost:3000>; anmelden als `alice` mit dem Passwort aus `e2e/auth.ts`.

## Konfiguration

Nur Umgebungsvariablen, beim ersten Zugriff geprüft (`src/server/config.ts`); die Liste steht in
[`ARCHITECTURE.md`](https://github.com/Speicherstadt/verzweigt/blob/main/ARCHITECTURE.md#aufbau).

## Prüfungen

```sh
bun run build       # auch für Lint und Typecheck: erzeugt src/routeTree.gen.ts und src/paraglide
bun run lint        # Biome und checks
bun run typecheck
bun run test        # Vitest
bun run e2e         # Playwright gegen Forgejo im Container
bun run screenshots # docs/screenshots/, hell und dunkel; auf Deutsch in de/, was docs/de/ von dort verlinkt
```

Die E2E-Tests starten `codeberg.org/forgejo/forgejo` in der Version aus `e2e/forgejo-version.ts` als Container
`verzweigt-e2e-forgejo` (Port 3001), legen die Testdaten über die API an (`e2e/seed.ts`) und starten den gebauten
Server auf Port 3100, dazu einen zweiten ohne Anmeldung und ohne Render-Token (Markdown mit `marked`) auf 3102.
axe prüft jede Seite hell und dunkel auf dem Desktop und in Telefon-Breite (Projekte in `playwright.config.ts`).
Welche Testdaten die Tests anlegen, welche sie nur lesen dürfen und was ein neuer Test selbst anlegt, steht in
[`docs/internals/testdaten.md`](https://github.com/Speicherstadt/verzweigt/blob/main/docs/internals/testdaten.md) auf GitHub.

### Wenn Listen-Tests fehlschlagen

Die Container bleiben stehen und werden beim nächsten Lauf wiederverwendet; die Daten früherer Läufe bleiben darin.
Schlagen Listen-Tests nach vielen Läufen fehl, `docker rm -f verzweigt-e2e-forgejo verzweigt-e2e-runner` und neu
starten.

## API-Client

`bun run api:generate` erzeugt `src/server/forgejo/schema.gen.ts` aus der Swagger-Spezifikation der Forgejo-Version in
`e2e/forgejo-version.ts`. Für eine neue Forgejo-Version: die Version dort ändern, `bun run api:generate`, dann alle
Prüfungen.

## Konventionen

- Server-Funktionen in `src/server/fns/` exportieren nur `createServerFn` und Konstanten. Was sie benutzen, liegt in
  `src/server/*.ts`; sonst bleibt es nach dem Entfernen der Handler im Browser-Bundle hängen (Shiki, sanitize-html).
  Schemas, die Formulare oder andere Dateien mitbenutzen, liegen in `src/lib/schemas/`; exportiert in `fns/` zögen sie
  Zod in das Startpaket jeder Seite.
- Fehler aus Forgejo sind Werte (`Result`); `unwrap` macht daraus die 404-Seite oder die Fehlerseite.
- Seiten laden ihre Daten im Loader mit `ensureQueryData` und lesen sie mit `useSuspenseQuery`, mit denselben
  `queryOptions` aus `src/queries/`. So rendert der Server die Seite, und der Router lädt beim Hover vor.
- Listen ab 100 Einträgen (Commits ab 40, Diff-Dateien ab 20) virtualisiert `src/components/VirtualList.tsx`.
- Farben nur als Tokens aus `src/styles/themes/`; ein neues Theme ist eine Datei mit denselben Tokens.
- Kein `let` im Produktionscode (Tests ausgenommen): zuerst eine Funktion extrahieren, die den Wert zurückgibt, sonst
  `const` mit Ausdrücken, map/filter/reduce oder Array.from. Mutation über Umwege, etwa ein leeres `{} as …`, das
  später `Object.assign` oder Zuweisungen füllen, ersetzt `const` nicht.

## Doku-Website

Die Seiten direkt in `docs/` sind zugleich die Website unter <https://speicherstadt.org/verzweigt/>, gebaut aus
`website/` mit Astro Starlight und [`@speicherstadt/docs`](https://github.com/Speicherstadt/bausteine). Die Seiten für
Nutzerinnen und Nutzer sind englisch, die für Mitwirkende (diese und `mitwirken.md`) deutsch. Startseite und Übersicht
gibt es auch auf Deutsch (`docs/de/`, Anrede „du“, unter `/de/`): im selben Pull Request wie die englische Seite ändern,
mit deren Ankern (`## Text { #english-anchor }`). Jede Seite braucht
`description:` im Front Matter und einen Eintrag im Menü (`website/src/nav.ts`), Links aus `docs/` heraus gehen als
volle Adresse auf GitHub.
Unterordner wie `docs/internals/` werden nicht veröffentlicht. Vorschau:

```sh
cd website && bun install && bun run dev
```

Der Workflow `docs.yml` baut und prüft die Website in jedem Pull Request, der `docs/` oder `website/` berührt, und
veröffentlicht sie nach dem Merge auf GitHub Pages; vorab lokal mit `bun run build && bun run typecheck &&
bun run check:dist` in `website/`.

## Release

**Actions → Bump version → Run workflow** (lokal nur der Maintainer: `bun run release:patch|minor|major` auf `main`) taggt die Version;
`.github/workflows/release.yml` baut daraus das Image `tristanteu/verzweigt` für amd64 und arm64 (Docker Hub und
GHCR) und legt das GitHub-Release an. Dafür braucht das Repository die Secrets `DOCKER_PAT` (Docker Hub) und
`BUMP_DEPLOY_KEY`.
