# Roadmap

Jede Phase ist in sich nutzbar. Was eine Phase noch nicht kann, verlinkt auf dieselbe Seite in Forgejo.

## Phase 1: nur lesen, ohne Login (öffentliche Repos)

- Startseite „Erkunden“: Repos der Instanz mit Suche und Sortierung
- Seiten für Organisationen und Benutzer mit ihren Repos
- Repo-Übersicht mit Dateiliste, letztem Commit, README und Seitenleiste „Über“ und „Letzte Commits“
- Datei-Browser mit Highlighting, verlinkbaren Zeilen, Rohansicht, Download und Kopieren
- Auswahl von Branch und Tag
- Commit-Liste, auch für eine Datei oder einen Ordner
- Commit-Ansicht mit Diff (Split und Unified, virtualisiert)
- Releases mit Markdown-Notizen und Anhängen
- Mirror-Repos mit Kennzeichnung und Link zur Quelle
- Befehlspalette (⌘K / Strg+K) für Navigation und Repo-Suche
- Hell und dunkel, Deutsch und Englisch, Themes

## Phase 2: Login und Issues

- Anmelden mit OAuth2 über Forgejo, Sitzung im verschlüsselten Cookie
- Private Repos
- Issues lesen, anlegen und kommentieren, Labels und Meilensteine
- Benachrichtigungen
- Favoriten (Sterne) und Beobachten
- Dashboard mit Aktivität der eigenen Repos und Organisationen

## Phase 3: Pull Requests

- Liste der Pull Requests mit Filtern
- Ansicht eines Pull Requests mit Diff, Commits und Prüfungen
- Review-Kommentare an Zeilen
- Reviews absenden (kommentieren, zustimmen, Änderungen anfordern)
- Merge-Varianten (Merge, Rebase, Squash, Fast-forward)
- Hinweise auf Konflikte

## Phase 4: Betrieb

- Forgejo Actions: Läufe, Jobs und Logs
- Repo-Einstellungen
- Verweise in die Administration von Forgejo
- Webhooks

## Grenzen der API

Gegen Forgejo 17.0.2 geprüft; was hier fehlt, verlinkt Verzweigt auf die Seite in Forgejo oder löst es selbst.

- **Diskussion als erledigt markieren** gibt es nur im Web-UI (`POST …/resolve_conversation`,
  `routers/web/web.go`); die API liefert den Zustand nur lesend (`resolver` am Review-Kommentar). Verzweigt zeigt ihn
  und verlinkt zum Markieren nach Forgejo, bis die API es kann.
- **Konflikte:** nur `mergeable: false` am Pull Request, keine Liste der Dateien. Ein Merge, der nicht geht, antwortet
  mit 405 und je nach Grund verschiedenen Texten, bei Konflikten „Please try again later“ (`routers/api/v1/repo/pull.go`);
  Verzweigt zeigt eine eigene Meldung.
- **Review als Entwurf** (`PENDING`) braucht einen Text, sonst 422 („requires a body“,
  `routers/api/v1/repo/pull_review.go`); nur `COMMENT` geht auch mit Zeilenkommentaren allein.
- **Threads:** Die API kennt keine Antworten; Verzweigt gruppiert Zeilenkommentare nach Datei und Zeile. Die Timeline
  enthält sie nicht, sie kommen je Review aus `…/reviews/{id}/comments`. Bearbeiten über
  `PATCH /repos/{owner}/{repo}/issues/comments/{id}`.
- **Dateien eines Pull Requests** ohne Patch; den Diff liefert `…/pulls/{index}.diff` wie bei Commits.
- **Logs von Actions** nur als Ganzes, ohne Stream: Laufende Jobs werden abgefragt.
