---
title: "Documentation: install, use and develop"
description: The entry point to the Verzweigt docs - install and configure it, see what it can do, how it protects Forgejo and how to contribute.
---

# Documentation

## Set up

<div class="grid cards" markdown>

- :material-server-outline:{ .lg .middle } **[Installation](installation.md)**

    ---

    Docker, Compose or Podman, reverse proxy and updates

- :material-wrench-outline:{ .lg .middle } **[Configuration](configuration.md)**

    ---

    Environment variables, Markdown rendering, rate limits

- :material-palette-outline:{ .lg .middle } **[Themes](themes.md)**

    ---

    Light, dark and your own theme

</div>

## Use

<div class="grid cards" markdown>

- :material-source-pull:{ .lg .middle } **[Features](features.md)**

    ---

    Code, issues, pull requests, Actions, settings and agents

- :material-login:{ .lg .middle } **[Sign in with Forgejo](configuration.md#sign-in)**

    ---

    OAuth2 application, sessions and several devices

- :material-shield-check-outline:{ .lg .middle } **[Security](security.md)**

    ---

    Untrusted content, sign-in and reporting a problem

</div>

## Develop

<div class="grid cards" markdown>

- :material-code-tags:{ .lg .middle } **[Development](entwicklung.md)**

    ---

    Setup, checks and releases (in German)

- :material-account-group-outline:{ .lg .middle } **[Contributing](mitwirken.md)**

    ---

    Issues, pull requests and review (in German)

- :material-sitemap-outline:{ .lg .middle } **[Architecture](https://github.com/Speicherstadt/verzweigt/blob/main/ARCHITECTURE.md)**

    ---

    How the parts fit together (on GitHub, in German)

</div>

## How it works

Verzweigt reads repositories, code, commits, diffs, releases, issues, pull requests and Actions runs through the
Forgejo API.

The browser never talks to Forgejo, except to sign in on Forgejo's page and to download the source code archive of a
release. Verzweigt talks to the Forgejo API on the
server, renders the page and sends HTML.

There is no database and no state: every setting is an environment variable. Details for the curious are in
[Security](security.md) and in the [architecture](https://github.com/Speicherstadt/verzweigt/blob/main/ARCHITECTURE.md).
