# Testdaten der E2E-Tests

Interna zu [Entwicklung](../entwicklung.md), nicht Teil der Website.

## Forgejo Actions und Runner

Für Forgejo Actions startet neben dem Forgejo-Container der E2E-Tests (`verzweigt-e2e-forgejo`) ein Forgejo-Runner (`e2e/runner.ts`, Image und Version dort) als Container
`verzweigt-e2e-runner` im Netz des Forgejo-Containers. Er ist über die API für das Repo `acme/pipelines` registriert
und führt dessen Workflows (`e2e/seed-actions.ts`) mit dem Executor `host` im eigenen Container aus, ohne Docker im
Runner. `gated.yml` prüft dort jeden neuen Pull Request und wird erst grün, wenn er das Label `go` trägt; so läuft
die Prüfung sicher noch, während der Test des Auto-Merge (`e2e/auto-merge.spec.ts`) plant und abbricht. Der Job
wartet höchstens vier Minuten und gibt den Runner danach frei. `dispatch.yml` und `artifact.yml` liegen in
`e2e/workflows/` und laufen nur von Hand: das erste mit Eingaben aller Arten, das zweite lädt ohne Node und curl, nur
mit Bash, zwei Artefakte über das Protokoll v3 hoch, eins davon gleich fällig; abgelaufen ist es, sobald ein Test die
Cron-Aufgabe `cleanup_actions` startet. Läuft der Runner nicht oder hängt er an einem alten Forgejo-Container, registriert der nächste Lauf einen
neuen.

## Einstellungen, Organisationen und Forks

Die Einstellungen prüft axe in `acme/governance` (`e2e/seed-settings.ts`), in dem alice Admin ist, mit einer Regel für
`main`, einem geschützten Tag und einem Deploy Key; Tests, die Einstellungen ändern, legen eigene Repos von alice an,
damit diese Daten gleich bleiben. Dazu kommen dort ein Webhook und ein Push-Mirror, ein Secret und eine Variable an
`alice/dotfiles`, bei alice selbst und in der Organisation `workshop`, deren Owner alice ist
(`e2e/seed-operations.ts`), dort auch das Team `reviewers` mit alice (`e2e/seed-orgs.ts`). Die Tests für
Organisationen (`e2e/settings-org.spec.ts`) legen je eine eigene Organisation und weitere Personen an und löschen sie
am Ende.
`acme/upstream` hat zwei Forks (`e2e/seed-forks.ts`): `alice/upstream` liegt einen Commit hinter der Quelle,
`workshop/upstream` hat einen eigenen. Tests, die forken, legen eigene Personen an.

## Darstellung, Webhooks und Kontoseiten

Der letzte Commit in `alice/dotfiles` hat einen langen Titel, den die Seitenleiste in einer Zeile kürzt: Daran prüft
`e2e/appearance.spec.ts`, dass die Repo-Übersicht auf dem Telefon nicht breiter als der Bildschirm wird.
Tests für Webhooks, Mirrors und Actions-Einstellungen legen eigene private Repos und Organisationen an und löschen sie
am Ende wieder. Die Kontoseiten (`e2e/settings-account.spec.ts`) ändern nie alice: Jeder Test legt eine eigene Person
an, meldet sich als sie an (`signIn` in `e2e/auth.ts`) und löscht sie am Ende. Der GPG-Schlüssel des Tests gehört zur
Adresse `gpg-e2e@example.org`; wer sie aus einem abgebrochenen Lauf noch hat, wird vorher gelöscht.

## Branches, Reaktionen und Pull Requests

Branches, Löschen beim Merge und Review-Anfragen (`e2e/branches.spec.ts`) prüfen die Tests je in einem eigenen
Repo von alice, das sie am Ende löschen; `acme/showcase` lesen sie nur. Ebenso Reaktionen und das Löschen von
Kommentaren (`e2e/reactions.spec.ts`), in öffentlichen Repos, damit auch die Ansicht ohne Anmeldung sie sieht.
Die Liste der Pull Requests prüfen die Tests in `acme/review-queue` (`e2e/seed-queue.ts`): je ein offener Pull
Request pro Zustand (bereit mit und ohne Prüfung, Prüfung rot, Konflikt, Entwurf, Review von alice angefragt,
Änderungen angefordert); die Tests lesen es nur.

## Große Diffs und Dateisuche

Große Diffs prüfen die Tests in `acme/large-diff`
(`e2e/seed-large.ts`): ein Pull Request mit einer Datei von 50.000 Zeilen, einem Lockfile und einer nach
`.gitattributes` erzeugten Datei, ein zweiter mit einem Diff über 8 MB; die Beschreibung des Repos ist der Marker,
dass es fertig angelegt ist.
Die Dateisuche prüfen die Tests in `acme/many-files` (`e2e/seed-files.ts`): 10.001 Dateien in einem Commit, mehr
als die Suche lädt; das Anlegen dauert gut zwei Minuten, die Beschreibung ist auch hier der Marker.
