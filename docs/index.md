---
title: A modern web UI for Forgejo and Codeberg
description: Verzweigt is a modern, open-source web UI for Forgejo and Codeberg. One container in front of any Forgejo instance, built only on the Forgejo API.
hide:
  - navigation
  - toc
---

<!-- Die Startseite: Verzweigt in Bildern. Alle Funktionen stehen in features.md; die Bilder entstehen mit
     bun run screenshots. -->

<div class="showcase-hero" markdown>

<p class="showcase-kicker">Open source · one container · no database</p>

# Verzweigt: a modern web UI for <span class="showcase-akzent">Forgejo</span>

<p class="showcase-claim">One container in front of any Forgejo instance, such as Codeberg or your own. Fast and accessible, light and dark,
in English and German. Built only on the Forgejo API; Forgejo stays untouched and keeps its own interface.</p>

[Install](installation.md){ .md-button .md-button--primary } [Documentation](overview.md){ .md-button } [Quick start](#quick-start){ .md-button }

</div>

<div class="showcase-shot showcase-shot--hero" markdown>
![A repository in Verzweigt: file list, last commit, README and recent commits](screenshots/repo-light.png#only-light){ width="1440" height="900" }
![A repository in Verzweigt: file list, last commit, README and recent commits](screenshots/repo-dark.png#only-dark){ width="1440" height="900" }
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Code</span>

## Read and edit code

Syntax highlighting, linkable line ranges and permalinks. With write access, edit text files in the browser and
commit directly or as a pull request.

[Code and files](features.md#browse-code)
</div>
<div class="showcase-shot" markdown>
![A source file with line numbers, four highlighted lines and buttons for raw view, download and copy](screenshots/blob-light.png#only-light){ width="1440" height="900" loading="lazy" }
![A source file with line numbers, four highlighted lines and buttons for raw view, download and copy](screenshots/blob-dark.png#only-dark){ width="1440" height="900" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Pull requests</span>

## See what is ready to merge

The pull request list of a repository shows checks, conflicts, drafts and review state. Signed in, you review,
approve and merge in Verzweigt, as far as your rights go.

[Pull requests](features.md#review-pull-requests)
</div>
<div class="showcase-shot" markdown>
![Pull request list of a repository with quick filters, check results, review state and size](screenshots/pulls-light.png#only-light){ width="1440" height="900" loading="lazy" }
![Pull request list of a repository with quick filters, check results, review state and size](screenshots/pulls-dark.png#only-dark){ width="1440" height="900" loading="lazy" }
</div>
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Inbox</span>

## Work through reviews with the keyboard

Signed in, one inbox holds the pull requests of all repositories: review requested from you, opened by you, or all
open ones.

[The inbox](features.md#pull-request-inbox)
</div>
<div class="showcase-shot" markdown>
![Pull request inbox with all open pull requests of one owner](screenshots/inbox-light.png#only-light){ width="1440" height="900" loading="lazy" }
![Pull request inbox with all open pull requests of one owner](screenshots/inbox-dark.png#only-dark){ width="1440" height="900" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Coding agents</span>

## Connect your coding agent

A token form link, a `SKILL.md` for agents with a shell and an MCP configuration for those without. Verzweigt
never creates, stores or shows the token.

[Coding agents](features.md#connect-coding-agents)
</div>
<div class="showcase-shot" markdown>
![The Agents settings page: create a token in Forgejo, then copy or download the skill](screenshots/agents-light.png#only-light){ width="1440" height="900" loading="lazy" }
![The Agents settings page: create a token in Forgejo, then copy or download the skill](screenshots/agents-dark.png#only-dark){ width="1440" height="900" loading="lazy" }
</div>
</div>

<div class="showcase-center" markdown>

## And much more

</div>

<div class="showcase-cards showcase-cards--sechs" markdown>
<div markdown>
**🐛 Issues**

Filters, templates, attachments, labels, milestones and dependencies.
[Issues](features.md#work-on-issues)
</div>
<div markdown>
**▶️ Forgejo Actions**

Follow logs while a run is in progress, re-run, cancel and download artifacts.
[Actions](features.md#watch-forgejo-actions)
</div>
<div markdown>
**🏷️ History and releases**

Commits by day, split and unified diffs, releases with attachments.
[History](features.md#history-and-releases)
</div>
<div markdown>
**⚙️ Repository settings**

Access, branch protection, webhooks and mirrors.
[Settings](features.md#manage-a-repository)
</div>
<div markdown>
**👥 Organizations**

Profile, members, teams, labels and webhooks.
[Organizations](features.md#manage-an-organization)
</div>
<div markdown>
**🔒 Secure by design**

The browser talks to Forgejo only to sign in and to download source code archives of releases.
[Security](security.md)
</div>
</div>

<div class="showcase-center" markdown>

## Quick start { #quick-start }

</div>

Run this in a terminal on a machine with Docker:

```bash
docker run -p 3000:3000 -e FORGEJO_URL=https://codeberg.org tristanteu/verzweigt
```

Open <http://localhost:3000>. For a permanent setup with Compose or Podman see [Installation](installation.md), for
all settings [Configuration](configuration.md).

<div class="showcase-center" markdown>

[Install](installation.md){ .md-button .md-button--primary } [Documentation](overview.md){ .md-button } [On GitHub](https://github.com/Speicherstadt/verzweigt){ .md-button }

</div>
