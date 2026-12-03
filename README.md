<div align="center">

<h1>Verzweigt: Forgejo, with a modern face.</h1>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/repo-dark.png">
  <img src="docs/screenshots/repo-light.png" alt="Verzweigt showing a Forgejo repository: file list, last commit, README and a sidebar with recent commits" width="900">
</picture>

**A fast, modern web interface for any Forgejo instance, Codeberg or self-hosted, built only on the Forgejo API.**

Browse repositories, code, commits, diffs and releases in a clean interface, light and dark, in English and German.
One container in front of your Forgejo: no database, no plugin, nothing to change on the forge.

[![CI](https://github.com/Speicherstadt/verzweigt/actions/workflows/ci.yml/badge.svg)](https://github.com/Speicherstadt/verzweigt/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Speicherstadt/verzweigt?logo=github&label=release)](https://github.com/Speicherstadt/verzweigt/releases/latest)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue)](LICENSE)
[![Docs](https://img.shields.io/badge/docs-speicherstadt.github.io-4f46e5)](https://speicherstadt.github.io/verzweigt/)
[![Docker pulls](https://img.shields.io/docker/pulls/tristanteu/verzweigt?logo=docker&logoColor=white)](https://hub.docker.com/r/tristanteu/verzweigt)

[Why?](#why-verzweigt) •
[Features](#features) •
[Quick start](#quick-start) •
[FAQ](#faq) •
[Documentation](https://speicherstadt.github.io/verzweigt/) •
[Development](#development)

</div>

## Why Verzweigt?

**Forgejo is a great forge. Its interface deserves to feel like one.**

Forgejo is lightweight, community-run and easy to host, but its web interface is server-rendered templates with a
look from another decade. Verzweigt puts a modern interface in front of it, without forking or patching Forgejo.

- **Works with any Forgejo**: it only talks to the public API, so it runs in front of Codeberg or your own instance,
  and Forgejo's own interface keeps working next to it.
- **Fast**: rendered on the server, data prefetched on hover, virtualised lists for folders with thousands of files and
  diffs with hundreds of changed files; large and generated files in a diff load when expanded and draw in chunks.
- **Safe by default**: the browser never talks to Forgejo except to sign in, a strict Content Security Policy, sanitised Markdown, raw
  files in a sandbox ([Security](https://speicherstadt.github.io/verzweigt/security.html)).
- **Nothing to operate**: one container, a few environment variables, no state to back up.

## Features

Browse without an account, or sign in with Forgejo for private repositories, issues, pull requests and running your
repositories ([phases 1 to 4 of the roadmap](ROADMAP.md)); every page links to the same page in Forgejo for everything
else.

| Area | What Verzweigt does |
|---|---|
| 🧭 Explore | Repository search across the instance with sorting, pages for organisations and users, recently viewed repositories, command palette (⌘K / Ctrl+K) |
| 📂 Code | File browser with syntax highlighting (Shiki, on the server), linkable line ranges (`#L10-L20`), raw view, download and copy; branches and tags in a searchable picker; a list of branches where you create a branch from a branch, tag or commit and delete one (not the default or a protected branch); go to any file of the repository with `t` and switch branch with `w` (`?` lists the shortcuts, which can be turned off); mirrors and forks with their source |
| 📝 Markdown | READMEs, release notes, issues and comments rendered like in Forgejo, relative links and images resolved, alerts (`> [!NOTE]`) as boxes; with a [render token](https://speicherstadt.github.io/verzweigt/configuration.html#markdown-rendering) by Forgejo itself |
| 🔑 Sign-in | [Sign in with Forgejo](https://speicherstadt.github.io/verzweigt/configuration.html#sign-in) (OAuth2), private repositories, a dashboard with activity, your repositories and organisations, notifications, stars and watching |
| 🐞 Issues | Lists with open/closed, search and filters by label and milestone; your issues across repositories; open, comment with Markdown preview, edit, delete, close and reopen; reactions on issues, pull requests and comments; labels and milestones; milestone progress |
| 🔀 Pull requests | Lists with the same filters, each row with checks, conflict, draft, review state (approved, changes requested, your review requested) and size; quick filters “Ready”, “Broken” and “Waiting for me” on the loaded page; an inbox across all repositories (review requested, created by you, all open, per owner) to work through with `j`, `k`, `Enter` and `o`; open new ones from a comparison of two branches (commits and changed files, “New pull request” in the list or “Compare” per branch); edit title and description; conversation with reviews and checks, commits and files; comments on lines with replies, reviews that comment, approve or request changes, or approve with one click from the header; request reviews and withdraw requests; merge, rebase, squash or fast-forward, as the repository allows, now or automatically once the required checks pass (and cancel that again), deleting the branch afterwards if you like; update a branch that is behind its target by merge or rebase; conflicts and drafts marked |
| ⚙️ Actions | Workflow runs with filters by workflow and status; jobs with their steps and logs (colours kept, live while running); re-run a run or a single job, cancel a run; run a workflow by hand on a branch with its inputs; download and delete artifacts |
| 🛠️ Settings | For repository admins: description, visibility, features, merge styles and default branch; rename, transfer (accept or decline incoming ones), archive; collaborators and teams, deploy keys, branch and tag protection; webhooks with test delivery; push mirrors and the interval of pull mirrors, synced on demand |
| 👤 Account | Your profile, privacy and avatar; email addresses; SSH and GPG keys (GPG verified by signature, also later); OAuth2 applications, with the client secret shown once; blocked users |
| 🏢 Organizations | For owners: profile, visibility and avatar; rename and delete (confirmed by typing the name); members; teams with administrator or per-area access, all repositories, their members and repositories; webhooks. Members see members and their teams and show or hide their own membership |
| 🤖 Agents | A page under your settings to connect coding agents: a Forgejo token form with the recommended permissions filled in, a skill (`SKILL.md`) for agents with a shell and an MCP configuration for clients without one, both for your instance; Verzweigt never sees the token |
| 🔑 Secrets and runners | Actions secrets (names only, values never shown), variables and runners for a repository, an organization or yourself: add, replace, rename, delete; register a runner and get its configuration |
| 🕓 History | Commits grouped by day for the repository, a folder or a file; split and unified diffs, collapsible and virtualised for large changes, with lockfiles and generated files collapsed, large files loaded on expand and drawn 1,000 lines at a time, and diffs over 8 MB still listing their files; releases with notes and attachments; with write access create, edit, publish and delete releases and upload, rename and delete their assets (downloads always through Verzweigt) |
| 🎨 Interface | Light, dark or system; English and German; [themes](https://speicherstadt.github.io/verzweigt/themes.html) as CSS tokens; checked with axe in both modes and at phone width |
| 🔒 Operation | One container for amd64 and arm64, [Compose and Podman Quadlet](https://speicherstadt.github.io/verzweigt/installation.html), health check, [hardened defaults](https://speicherstadt.github.io/verzweigt/security.html) |

## Screenshots

<table>
  <tr>
    <td width="50%"><a href="docs/screenshots/explore-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/explore-dark.png"><img src="docs/screenshots/explore-light.png" alt="Explore page listing the repositories of a Forgejo instance with search and sorting"></picture></a><br><sub><b>Explore</b>: every repository of the instance, searchable and sorted</sub></td>
    <td width="50%"><a href="docs/screenshots/repo-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/repo-dark.png"><img src="docs/screenshots/repo-light.png" alt="Repository overview with file list, README and recent commits"></picture></a><br><sub><b>Repository</b>: files, README and the latest commits at a glance</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/screenshots/blob-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/blob-dark.png"><img src="docs/screenshots/blob-light.png" alt="Source file with syntax highlighting and line numbers"></picture></a><br><sub><b>Code</b>: highlighted on the server, every line linkable</sub></td>
    <td width="50%"><a href="docs/screenshots/commits-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/commits-dark.png"><img src="docs/screenshots/commits-light.png" alt="Commit history grouped by day"></picture></a><br><sub><b>History</b>: commits grouped by day, for a folder or a file too</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/screenshots/pulls-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/pulls-dark.png"><img src="docs/screenshots/pulls-light.png" alt="Pull request list with checks, conflicts, review state and the quick filters Ready, Broken and Waiting for me"></picture></a><br><sub><b>Pull requests</b>: checks, conflicts and reviews per row, with quick filters</sub></td>
    <td width="50%"><a href="docs/screenshots/inbox-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/inbox-dark.png"><img src="docs/screenshots/inbox-light.png" alt="Pull request inbox across repositories with groups, owner filter, quick filters and a keyboard shortcuts button"></picture></a><br><sub><b>Inbox</b>: open pull requests of every repository, worked through with the keyboard</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/screenshots/agents-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/agents-dark.png"><img src="docs/screenshots/agents-light.png" alt="Connect agents page with the recommended token permissions, a skill for agents with a shell and an MCP configuration"></picture></a><br><sub><b>Agents</b>: token, skill and MCP configuration for coding agents</sub></td>
    <td width="50%"><a href="docs/screenshots/account-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/account-dark.png"><img src="docs/screenshots/account-light.png" alt="Account settings with profile, privacy and avatar, and the sections emails, SSH and GPG keys, OAuth apps and blocked users"></picture></a><br><sub><b>Account</b>: profile, keys, emails, OAuth apps and blocked users</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/screenshots/team-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/team-dark.png"><img src="docs/screenshots/team-light.png" alt="Team of an organization with its members, repositories and access per area"></picture></a><br><sub><b>Teams</b>: members, repositories and access of an organization's team</sub></td>
    <td width="50%"><a href="docs/screenshots/compare-light.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/compare-dark.png"><img src="docs/screenshots/compare-light.png" alt="Comparison of two branches with the form to open a pull request, its commits and changed files"></picture></a><br><sub><b>New pull request</b>: compare two branches, then open the pull request</sub></td>
  </tr>
</table>

## Verzweigt and the alternatives

| | What it is | Where Verzweigt differs |
|---|---|---|
| [Forgejo web UI](https://forgejo.org) | The built-in interface, complete and server-rendered | Verzweigt covers code, issues, pull requests, Actions and running repositories so far, faster to navigate and modern in look; Forgejo stays reachable |
| [Gitea](https://about.gitea.com) | The project Forgejo forked from, with a similar interface | Verzweigt is a front end, not a forge; it is tested against Forgejo |
| [GitHub](https://github.com) | Hosted forge with a polished interface | Verzweigt brings a similar experience to a forge you host yourself |

## Quick start

```bash
docker run -p 3000:3000 -e FORGEJO_URL=https://codeberg.org tristanteu/verzweigt
```

Open http://localhost:3000. For a permanent setup use [`deploy/compose.yml`](deploy/compose.yml) or the Podman
Quadlet [`deploy/verzweigt.container`](deploy/verzweigt.container), behind a reverse proxy for HTTPS; the steps are in
[Installation](https://speicherstadt.github.io/verzweigt/installation.html), every setting in [Configuration](https://speicherstadt.github.io/verzweigt/configuration.html).

## FAQ

<details>
<summary><b>Do I have to change my Forgejo installation?</b></summary>

No. Verzweigt needs nothing but the URL of your instance. Forgejo and its own interface keep working; Verzweigt runs
next to it, for example on its own subdomain.
</details>

<details>
<summary><b>Can I log in, open issues or review pull requests?</b></summary>

Yes: sign in with your Forgejo account once the instance has an OAuth2 application for
Verzweigt ([Configuration](https://speicherstadt.github.io/verzweigt/configuration.html#sign-in)). With write access
you can also run workflows by hand, re-run and cancel Forgejo Actions runs and delete their artifacts, and as a repository admin change its settings, access, webhooks
and mirrors. Secrets, variables and runners are there for repository and organization owners and for yourself. You
manage your own account, and organization owners their profile, members, teams and webhooks, and rename or delete it. What the API cannot do
([roadmap](ROADMAP.md)) stays one click away: every page links to the same page in Forgejo.
</details>

<details>
<summary><b>Does it work with Gitea?</b></summary>

It is built and tested against Forgejo only. Much of the API is shared with Gitea, but that is not tested.
</details>

<details>
<summary><b>Is it safe?</b></summary>

Verzweigt shows content anyone can push, so it treats every file as untrusted: the browser only talks to Verzweigt,
scripts run only with the nonce of the request, raw files are served in a sandbox and HTML only as plain text,
Markdown passes a sanitiser, and paths cannot leave the repository. Details in [Security](https://speicherstadt.github.io/verzweigt/security.html). There is
no independent audit yet, but the code is open for anyone to check. Please report
problems privately via [security advisories](https://github.com/Speicherstadt/verzweigt/security/advisories/new).
</details>

<details>
<summary><b>Is Verzweigt developed with AI?</b></summary>

Yes, largely with coding agents, but not unchecked: every change comes with tests (unit tests and end-to-end tests
against a real Forgejo, with axe for accessibility), fresh agents review it and report only what a failing test
proves, and a human merges. How that works is in [Contributing](docs/mitwirken.md) (German).
</details>

## Documentation

Everything in detail, with search: **https://speicherstadt.github.io/verzweigt/**. To get started [Installation](https://speicherstadt.github.io/verzweigt/installation.html) and
[Configuration](https://speicherstadt.github.io/verzweigt/configuration.html), for the background [Security](https://speicherstadt.github.io/verzweigt/security.html), the
[architecture](ARCHITECTURE.md) and the [roadmap](ROADMAP.md).

## Development

Requires Bun 1.4 and Docker (for the end-to-end tests).

```bash
git clone https://github.com/Speicherstadt/verzweigt && cd verzweigt
bun install
bun scripts/dev-forgejo.ts
```

The last command starts a Forgejo with test data and prints the command for `bun run dev`. Built with TanStack Start,
React 19, Tailwind 4, Radix, Shiki and Paraglide. Building, checks and releases: [Development](docs/entwicklung.md),
how a change gets in: [Contributing](docs/mitwirken.md) (both in German). Issues and pull requests are welcome; a good
bug report names the Forgejo instance (or version) and the page URL.

---

<div align="center">

⭐ Like Verzweigt? A [star on GitHub](https://github.com/Speicherstadt/verzweigt) helps others find it.<br>
🐛 [Report a bug](https://github.com/Speicherstadt/verzweigt/issues/new) · 💡 [Request a feature](https://github.com/Speicherstadt/verzweigt/issues/new)

<sub>License: <a href="LICENSE">AGPL-3.0-only</a> · © Tristan Teufel and contributors<br>
Changed versions you pass on or run for others must offer their source code under the AGPL; a commercial license without these obligations is available via <a href="https://teufel-it.de">teufel-it.de</a>.<br>
Verzweigt is not affiliated with Forgejo, Codeberg, Gitea or GitHub.</sub>

</div>
