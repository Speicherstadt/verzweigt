---
title: "Features: code, issues and pull requests"
description: All Verzweigt features - browse and edit code, work on issues, review and merge pull requests, watch Actions and manage repositories.
---

# Features

Verzweigt covers code, issues, pull requests and running repositories (phases 1 to 4 of the
[roadmap](https://github.com/Speicherstadt/verzweigt/blob/main/ROADMAP.md)).

Jump to: [Code](#browse-code) · [Issues](#work-on-issues) · [Pull requests](#review-pull-requests) ·
[Actions](#watch-forgejo-actions) · [Settings](#manage-a-repository) · [Agents](#connect-coding-agents) ·
[What stays in Forgejo](#what-stays-in-forgejo)

## Repositories

- **Explore** the repositories of the instance, with search and sorting; pages for organisations and users.
- **Create a repository** for yourself or an organisation: empty, or with a README, a license and a `.gitignore`.
- **Import** code, branches and tags from any http(s) Git address, once or as a mirror.
- **Fork** a repository into your account or an organisation from its list of forks.
- **Sync a fork:** when its default branch is behind the source, the overview shows by how many commits and syncs it
  with one click. Forgejo can only do that while the branch has no commits of its own.
- **Command palette** (⌘K / Ctrl+K): search repositories, jump to pages and switch between light and dark.

## Browse code

- **Read** with server-side syntax highlighting, linkable line ranges, permalinks to the version you see, raw view,
  download and copy.
- **Forgejo addresses work:** file and folder addresses copied from Forgejo work too.
- **Branches and tags** in a searchable picker.
- **Branch list:** create a branch from a branch, tag or commit, and delete one (not the default or a protected
  branch).
- **READMEs** are rendered like in Forgejo.
- **Shortcuts** on any page of a repository: `t` finds a file, `w` switches branch or tag, `?` lists the shortcuts.
  Single-key shortcuts can be turned off under Preferences.

## Edit files

With write access, you change, rename, create or delete a text file in the browser, with a preview for Markdown.
Commit to the branch or to a new one that becomes a pull request.

- **Nothing is overwritten** if the file changed in the meantime.
- **Read-only** are binary files, files over 512 KB and files with mixed line endings.

## History and releases

- **Commits** grouped by day, for the repository, a folder or a file.
- **Diffs**, split and unified, with syntax highlighting.
- **Large changes** stay fast: generated files are collapsed, large files load on expand and are drawn in chunks.
- **Releases** with notes and attachments.
- **Manage releases** with write access: create one from a new or existing tag, as a draft or published; edit and
  delete it.
- **Assets:** with write access, upload, rename and delete them. Asset downloads go through Verzweigt; external assets are links.
- **Source code archives** (ZIP, tar.gz) of a published release come directly from Forgejo.

## Sign in with Forgejo

[Signing in](configuration.md#sign-in) adds:

- **Private repositories.**
- **Notifications:** mark one, all, or all of one repository as read.
- **Stars** with a list of yours, and watching.
- **Dashboard:** what waits for you (requested reviews, your pull requests with failed checks or a conflict, assigned
  issues) and the activity in your repositories.

## Work on issues

- **Lists** with sorting and filters for label, milestone, author and assignee, for pull requests too; your issues
  across repositories.
- **Open** issues with the repository's templates and forms.
- **Comment** with preview, quote, link to a single comment and edit.
- **Mention** people with `@` and issues with `#` from a list of suggestions.
- **Attach files** (choose, paste or drop them into the text), on your own issues, or on any with write access.
- **Delete comments**, also comments on lines of a pull request.
- **React** to issues, pull requests and comments.
- **Organise:** close, labels, milestones, assignees, due dates and dependencies; lock a conversation and pin issues
  to the top of the list.
- **Labels** (with write access): create, edit and delete them, with name, color, description, exclusive and
  archived.
- **Milestones** (with write access): create, edit and delete them, with title, description and due date; close or
  reopen them.

## Review pull requests

The list shows checks, conflicts, drafts and the review state of every open pull request and the size of all.

- **Quick filters** for what is [ready to merge](#what-the-quick-filters-count), what is broken (failed checks or a
  conflict) and, signed in, what waits for your review.
- **Open** a pull request from a comparison of two branches, with its commits and changed files; edit its title and
  description.
- **Read** the conversation with reviews and checks, the commits, and the files with a file tree.
- **“Viewed” mark** per file, which this browser remembers until the file changes.
- **Review:** comment on lines and reply; submit a review that comments, approves or requests changes, or approve
  with one click from the header.
- **Request reviews** and withdraw requests.
- **State at a glance:** checks, reviews and conflicts are at the top of every tab.
- **Merge** in the styles the repository allows, right away or [automatically](#auto-merge) once the checks pass
  (auto-merge, which you can cancel), and delete the branch afterwards.
- **Revert** a merged pull request with a new one.
- **Update a branch** that is behind its target by merge or, where the repository allows it, rebase.

### Pull request inbox

Signed in, **Pull requests** in the sidebar opens an inbox with the pull requests of all repositories: those whose review is
requested from you, those you opened, or all open ones, limited to one owner if you like.

Work through it with the keyboard: `j`/`k` to move, `Enter` to open, `o` to open in Forgejo, `?` for help.

### What the quick filters count

The quick filters look only at the pull requests on the current page: Forgejo's API cannot filter by checks,
conflicts or reviews.

“Ready” means all of this:

- open and not a draft;
- no conflict;
- checks passed or none;
- no changes requested;
- as many approvals as the branch protection of the target branch requires (none without protection).

Every request for changes counts, and approvals count even after new commits, because only repository admins can
read those protection settings.

### Auto-merge

Forgejo merges a scheduled auto-merge itself as soon as the checks that the branch protection of the target branch
requires have passed. Without such a rule, the next successful check is enough.

!!! warning ""

    Commits pushed in the meantime are merged too.

If that merge fails, Forgejo only writes it to its log, and the pull request still shows the auto-merge as
scheduled. Cancelling it then says that nothing is scheduled any more.

While checks run or an auto-merge waits, the pull request page reloads every few seconds. While it cannot be merged,
it reloads for up to a minute after each new commit, as Forgejo may still be checking for conflicts.

## Watch Forgejo Actions

- **Runs** filtered by workflow and status, jobs with their steps, and logs that update while a run is in progress.
- **Re-run** a run or a single job, or cancel it.
- **Run by hand** a workflow that has `workflow_dispatch`, on a branch you pick and with its inputs (text, number,
  switch, choice).
- **Artifacts:** download a run's artifacts as ZIP through Verzweigt, see which have expired, and delete them.

## Manage a repository

As its admin you set:

- **General:** description, website, visibility and template; which features are on; the default branch.
- **Pull requests:** merge styles and other defaults.
- **Name and owner:** rename, transfer and archive.
- **Access:** collaborators with read, write or admin access and, in organisations, teams; deploy keys.
- **Protection:** rules for protected branches (who may push, required approvals, status checks, signed commits,
  protected files) and protected tags.

### Webhooks and mirrors

- **Webhooks** of type Forgejo or Gitea for push, all or chosen events, with a branch filter and a test delivery.
- **Push mirrors** to other servers, synced at an interval, on every push or on demand.
- **Pull mirrors:** set the interval and sync now.

## Configure Forgejo Actions

You configure Forgejo Actions for a repository (as its owner), an organization (as its owner) or yourself. Your own
settings are in the account menu.

- **Secrets**, whose values Forgejo never shows again.
- **Variables.**
- **Runners** with their status, registered with a configuration snippet for forgejo-runner and deleted when no
  longer needed.

## Manage your account

Under **Settings**:

- **Profile:** name, pronouns, website, location, bio and privacy; upload or remove your avatar.
- **Email addresses:** add and delete them. The primary one is changed in Forgejo.
- **SSH keys:** see and delete them. New ones are added in Forgejo, whose API no longer accepts them from apps.
- **GPG keys:** add and delete them. A key without a verified address of yours is added with a signed token; verify a
  key added earlier the same way.
- **OAuth2 applications:** create them (the secret is shown once) and delete them.
- **Users:** block and unblock them.

Password, two-factor authentication and access tokens stay in Forgejo.

## Manage an organization

From the organization's page, owners:

- **edit the profile** (name, email, website, location, description, visibility) and avatar, and remove members;
- **create, edit and delete teams** with administrator access or access per area (code, issues, pull requests and
  more), optionally to all repositories;
- **add and remove** a team's members and repositories; adding someone to a team makes them a member;
- **manage labels**, available in all the organization's repositories;
- **manage webhooks**, like those of a repository but without a test delivery, which Forgejo's API only offers for
  repositories.

Members see the members and the teams and open their own teams. Everyone shows or hides their own membership on
their profile. The Owners team’s settings cannot be changed, and it cannot be deleted.

### Rename or delete an organization

In the danger zone of the profile, owners rename or delete the organization, each after typing its name. After a
rename, links with the old name redirect until someone else takes it. Forgejo deletes only an organization without repositories and packages.

## Connect coding agents

Under **Settings → Agents** you find:

- **A link to Forgejo's token form** with the recommended permissions selected: repository and issues read and write,
  your user read, no administration.
- **A skill** (`SKILL.md`) for agents with a shell, with the API of your instance and the calls for pull requests,
  reviews, merge, auto-merge, Actions and issues.
- **A configuration** for the MCP server forgejo-mcp, for clients without a shell.

You create the token in Forgejo and give it to the agent. Verzweigt never creates, stores or shows it.

## What stays in Forgejo

Leaving an organization or a team stays in Forgejo. Steps that only Forgejo can do link to Forgejo: resolving a
conflict, the full log of a job, editing some settings.
