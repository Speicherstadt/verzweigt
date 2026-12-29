---
title: "Doku: installieren, nutzen und entwickeln"
description: Der Einstieg in die Doku von Verzweigt - installieren und einrichten, was es kann, wie es Forgejo schützt und wie du mitentwickelst.
---

<!-- Die deutsche Fassung von ../overview.md: gleiche Anker. -->

# Dokumentation { #documentation }

Die Seiten unter „Einrichten“ und „Nutzen“ gibt es bisher nur auf Englisch.

## Einrichten { #set-up }

<div class="grid cards" markdown>

- :material-server-outline:{ .lg .middle } **[Installation](../installation.md)**

    ---

    Docker, Compose oder Podman, Reverse Proxy und Updates

- :material-wrench-outline:{ .lg .middle } **[Konfiguration](../configuration.md)**

    ---

    Umgebungsvariablen, Darstellung von Markdown, Rate Limits

- :material-palette-outline:{ .lg .middle } **[Themes](../themes.md)**

    ---

    Hell, dunkel und dein eigenes Theme

</div>

## Nutzen { #use }

<div class="grid cards" markdown>

- :material-source-pull:{ .lg .middle } **[Funktionen](../features.md)**

    ---

    Code, Issues, Pull Requests, Actions, Einstellungen und Agenten

- :material-login:{ .lg .middle } **[Mit Forgejo anmelden](../configuration.md#sign-in)**

    ---

    OAuth2-Anwendung, Sitzungen und mehrere Geräte

- :material-shield-check-outline:{ .lg .middle } **[Sicherheit](../security.md)**

    ---

    Nicht vertrauenswürdige Inhalte, Anmeldung und Probleme melden

</div>

## Entwickeln { #develop }

<div class="grid cards" markdown>

- :material-code-tags:{ .lg .middle } **[Entwicklung](../entwicklung.md)**

    ---

    Einrichten, Prüfungen und Releases

- :material-account-group-outline:{ .lg .middle } **[Mitwirken](../mitwirken.md)**

    ---

    Issues, Pull Requests und Review

- :material-sitemap-outline:{ .lg .middle } **[Architektur](https://github.com/Speicherstadt/verzweigt/blob/main/ARCHITECTURE.md)**

    ---

    Wie die Teile zusammenspielen (auf GitHub)

</div>

## So funktioniert es { #how-it-works }

Verzweigt liest Repositories, Code, Commits, Diffs, Releases, Issues, Pull Requests und Actions-Läufe über die
Forgejo-API.

Der Browser spricht nie mit Forgejo, außer zur Anmeldung auf dessen Seite und zum Herunterladen des Quellcode-Archivs
eines Releases. Verzweigt spricht auf dem Server mit der Forgejo-API, rendert die Seite und schickt HTML.

Es gibt keine Datenbank und keinen Zustand: Jede Einstellung ist eine Umgebungsvariable. Einzelheiten stehen unter
[Sicherheit](../security.md) und in der [Architektur](https://github.com/Speicherstadt/verzweigt/blob/main/ARCHITECTURE.md).
