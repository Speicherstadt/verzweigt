---
description: How Verzweigt keeps visitors and your Forgejo safe - no browser access to Forgejo, strict Content Security Policy, sandboxed raw files, sanitised Markdown.
---

# Security

Verzweigt shows content that anyone can push to a repository, so it treats every file, README and release note as
untrusted.

- **The browser never talks to Forgejo.** Pages, raw files (`/owner/repo/raw/…`) and avatars (`/api/avatar`) all come
  from Verzweigt; avatars only from the configured instance. Images that a README embeds from other sites (badges) load
  directly from there.
- **Strict Content Security Policy.** Scripts run only with the nonce of the request; no inline handlers, no frames
  (`frame-ancestors 'none'`), no plugins.
- **Raw files in a sandbox.** They are served with their own policy (`sandbox; default-src 'none'`) and
  `X-Content-Type-Options: nosniff`. HTML, JavaScript and other text files go out as plain text, unknown binary files
  as `application/octet-stream`; images, PDF, audio and video with their type. Paths with `.` or `..` segments are rejected, so a URL cannot leave the repository.
- **Sanitised Markdown.** Rendered HTML passes a fixed list of tags, attributes and URL schemes; CSS classes only as
  Forgejo allows them, so a README cannot cover the interface.
- **Anonymous access only** in this phase: Verzweigt sees what a visitor without login sees. The optional render token
  is used for Markdown alone ([Configuration](configuration.md#markdown-rendering)).
- **Error pages without internals**: details go to the server log, the page says only "Not found", "No access",
  "Too many requests" or "Forgejo unreachable".

Found a problem? Please report it privately through
[GitHub security advisories](https://github.com/Speicherstadt/verzweigt/security/advisories/new).
