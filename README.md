<div align="center">

<img src="public/favicon.svg" alt="Verzweigt logo" width="96">

<h1>Verzweigt: a modern web UI for Forgejo</h1>

**A fast, modern web interface for any Forgejo instance (Codeberg, self-hosted), built only on the Forgejo API.**<br>
Browse repositories, code, commits, diffs and releases with a clean shadcn look, light and dark, English and German.<br>
Open source (AGPL-3.0), one container, no database, nothing to change on your Forgejo.

[![CI](https://github.com/Speicherstadt/verzweigt/actions/workflows/ci.yml/badge.svg)](https://github.com/Speicherstadt/verzweigt/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Speicherstadt/verzweigt?logo=github&label=release)](https://github.com/Speicherstadt/verzweigt/releases/latest)
[![Docker pulls](https://img.shields.io/docker/pulls/tristanteu/verzweigt?logo=docker&logoColor=white)](https://hub.docker.com/r/tristanteu/verzweigt)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue)](LICENSE)

```bash
docker run -p 3000:3000 -e FORGEJO_URL=https://codeberg.org tristanteu/verzweigt
```

[Install](#-install) •
[Features](#-features) •
[Screenshots](#-screenshots) •
[Alternatives](#-verzweigt-and-the-alternatives) •
[FAQ](#-faq) •
[Roadmap](ROADMAP.md)

<img src="docs/screenshots/repo-light.png" alt="Verzweigt showing a Forgejo repository: file list, last commit, README and sidebar with recent commits" width="900">

</div>

## 💡 Why Verzweigt?

Forgejo is a great, lightweight Git forge, but its web interface is server-rendered Go templates with a look from
another decade. Verzweigt puts a modern interface in front of it without forking or patching Forgejo.

- **Works with any Forgejo**: it only talks to the public Forgejo API, so it runs in front of Codeberg or your own
  instance, and Forgejo keeps working as before.
- **Fast**: server-side rendering, data prefetched on hover, virtualised lists for folders with thousands of files and
  diffs with hundreds of changed files.
- **Safe by default**: the browser never talks to Forgejo, a strict Content Security Policy, sanitised Markdown, raw
  files served in a sandbox, HTML only as plain text.
- **Nothing to operate**: one container, configured with environment variables, no database.

Runs anywhere a container runs: Linux servers, NAS (Synology, Unraid), Raspberry Pi (amd64 and arm64 images).

## 🚀 Install

With Docker Compose ([`deploy/compose.yml`](deploy/compose.yml)):

```yaml
services:
  verzweigt:
    image: docker.io/tristanteu/verzweigt:latest
    restart: unless-stopped
    ports:
      - "3000:3000"
    environment:
      FORGEJO_URL: https://codeberg.org
    read_only: true
    security_opt:
      - no-new-privileges:true
    cap_drop: [ALL]
```

```bash
docker compose up -d
```

Open http://localhost:3000. For Podman there is a Quadlet in [`deploy/verzweigt.container`](deploy/verzweigt.container).

| Variable | Required | Meaning |
| --- | --- | --- |
| `FORGEJO_URL` | yes | Base URL of the Forgejo instance, for example `https://codeberg.org` |
| `THEME` | no | `neutral` (default) or `speicherstadt` |
| `FORGEJO_RENDER_TOKEN` | no | Token with only `read:misc`, so Forgejo renders Markdown itself; without it Verzweigt renders GitHub-flavoured Markdown on its own |

## ✨ Features

### 🧭 Explore

- **Repository search** across the instance with sorting, and pages for organisations and users.
- **Command palette** (⌘K / Ctrl+K) to jump to any repository or page.
- **Recently viewed** repositories in the sidebar.

### 📂 Code

- **File browser** with syntax highlighting (Shiki, rendered on the server), linkable line ranges (`#L10-L20`), raw
  view, download and copy.
- **Branches and tags** in a searchable picker.
- **README and Markdown** rendered like in Forgejo, with relative links and images resolved.
- **Binary and large files** offered as downloads; images shown inline.
- **Mirrors and forks** marked, with a link to the source.

### 🕓 History

- **Commit list** grouped by day, for the whole repository, a folder or a single file.
- **Commit view** with split and unified diffs, collapsible files, virtualised for large changes.
- **Releases** with Markdown notes and attachments.

### 🎨 Interface

- **Light, dark or system** colour scheme, **English and German**, themes as CSS tokens.
- **Accessible**: every page is checked with axe in light and dark mode.
- **Open in Forgejo** on every page, for everything Verzweigt does not do yet.

## 📸 Screenshots

<table>
  <tr>
    <td><img src="docs/screenshots/explore-light.png" alt="Explore page listing the repositories of a Forgejo instance with search and sorting"></td>
    <td><img src="docs/screenshots/repo-dark.png" alt="Repository overview in dark mode with file list and README"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/blob-light.png" alt="Source file with syntax highlighting and line numbers"></td>
    <td><img src="docs/screenshots/commits-dark.png" alt="Commit history grouped by day in dark mode"></td>
  </tr>
</table>

## 🔀 Verzweigt and the alternatives

Verzweigt is made for people who like Forgejo but want a modern interface for browsing code.

| | What it is | Where Verzweigt differs |
|---|---|---|
| [Forgejo web UI](https://forgejo.org) | The built-in interface, complete and server-rendered | Verzweigt is read-only for now, but faster to navigate and modern in look; Forgejo stays reachable |
| [Gitea](https://about.gitea.com) | The project Forgejo forked from, with a similar UI | Verzweigt is a separate front end, not a forge |
| [GitHub](https://github.com) | Hosted forge with a polished UI | Verzweigt brings a similar experience to your own, self-hosted Forgejo |

## ❓ FAQ

### Is there a modern web UI for Forgejo or Codeberg?
Yes. Verzweigt runs in front of any Forgejo instance, including Codeberg, and uses only its public API.

### Do I have to change my Forgejo installation?
No. Verzweigt needs nothing but the URL of your instance. Forgejo and its own interface keep working.

### Can I log in, open issues or review pull requests?
Not yet. Verzweigt is read-only for public repositories for now; login with OAuth2, issues and pull requests follow in the
next phases (see the [roadmap](ROADMAP.md)). Until then every page links to the same page in Forgejo.

### Does it work with Gitea?
It is built and tested against Forgejo only. Much of the API is shared with Gitea, but that is not tested.

## 📚 Documentation

| | |
|---|---|
| [Architecture](ARCHITECTURE.md) | how the parts fit together, rendering, security, operation |
| [Roadmap](ROADMAP.md) | the phases: read-only, login and issues, pull requests, operation |
| [Development](docs/entwicklung.md) | building, checks, tests, releases (German) |
| [Contributing](docs/mitwirken.md) | how a change gets in (German) |

## 🛠️ Development

Requires Bun 1.4 and Docker (for the end-to-end tests).

```bash
git clone https://github.com/Speicherstadt/verzweigt && cd verzweigt
bun install
bun scripts/dev-forgejo.ts
```

The last command starts a Forgejo with test data and prints the command for `bun run dev`. TanStack Start, React 19,
TanStack Query and Router, Tailwind 4, Radix, Shiki, Paraglide. Details: [Development](docs/entwicklung.md).

## 🤝 Contributing

Issues and pull requests are welcome. A good bug report names the Forgejo instance (or version) and the page URL.
Please run the checks from [Development](docs/entwicklung.md#prüfungen) (one-time setup there) before opening a pull
request.

---

<div align="center">

⭐ Like Verzweigt? A [star on GitHub](https://github.com/Speicherstadt/verzweigt) helps others find it.<br>
🐛 [Report a bug](https://github.com/Speicherstadt/verzweigt/issues/new) · 💡 [Request a feature](https://github.com/Speicherstadt/verzweigt/issues/new)

<sub>License: <a href="LICENSE">AGPL-3.0-only</a> · © Tristan Teufel and contributors<br>
Changed versions you pass on or run for others must offer their source code under the AGPL; a commercial license without these obligations is available via <a href="https://teufel-it.de">teufel-it.de</a>.<br>
Verzweigt is not affiliated with Forgejo, Codeberg, Gitea or GitHub.</sub>

</div>
