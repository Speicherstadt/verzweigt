---
description: Verzweigt is a modern, open-source web UI for Forgejo and Codeberg. One container in front of any Forgejo instance, built only on the Forgejo API.
---

# Verzweigt

**A modern web interface for any Forgejo instance, built only on the Forgejo API.**

Verzweigt runs as one container in front of Codeberg or your own Forgejo. It reads repositories, code, commits, diffs
and releases through the public API and shows them in a fast, accessible interface, light and dark, in English and
German. Forgejo itself stays untouched and keeps its own interface.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="screenshots/repo-dark.png">
  <img src="screenshots/repo-light.png" alt="Verzweigt showing a repository: file list, last commit, README and recent commits">
</picture>

## Quick start

```bash
docker run -p 3000:3000 -e FORGEJO_URL=https://codeberg.org tristanteu/verzweigt
```

Open <http://localhost:3000>. For a permanent setup with Compose or Podman see [Installation](installation.md), for
all settings [Configuration](configuration.md).

## What it does today

Verzweigt is read-only for public repositories (phase 1 of the [roadmap](https://github.com/Speicherstadt/verzweigt/blob/main/ROADMAP.md)):

- **Explore** the repositories of the instance, with search and sorting; pages for organisations and users.
- **Browse code** with server-side syntax highlighting, linkable line ranges, raw view, download and copy; branches
  and tags in a searchable picker; READMEs rendered like in Forgejo.
- **Follow history**: commits grouped by day, for the repository, a folder or a file; split and unified diffs;
  releases with notes and attachments.
- **Find anything** with the command palette (⌘K / Ctrl+K).

Login, private repositories, issues and pull requests follow in the next phases. Until then every page links to the
same page in Forgejo.

## How it works

The browser only talks to Verzweigt; Verzweigt talks to the Forgejo API on the server, renders the page and sends
HTML. There is no database and no state: every setting is an environment variable. Details for the curious are in
[Security](security.md) and in the [architecture](https://github.com/Speicherstadt/verzweigt/blob/main/ARCHITECTURE.md).
