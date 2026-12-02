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
