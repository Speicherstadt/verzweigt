---
title: "Security: untrusted content and sign-in"
description: How Verzweigt protects visitors and your Forgejo - encrypted sessions, strict Content Security Policy, sandboxed raw files, sanitised Markdown.
---

# Security

Verzweigt shows content that anyone can push to a repository, so it treats every file, README and release note as
untrusted.

- **The browser never talks to Forgejo**, except to sign in on Forgejo's own page and to download the
  source code archive (ZIP, tar.gz) of a release.
    - Pages, raw files (`/owner/repo/raw/…`), release assets (`/owner/repo/releases/…/assets/…`, always as a
      download) and avatars (`/api/avatar`) all come from Verzweigt; avatars only from the configured instance.
    - External release assets are links to where they are stored.
    - Images that a README embeds from other sites (badges) load directly from there.
- **Strict Content Security Policy.** Scripts run only with the nonce of the request; no inline handlers, no frames
  (`frame-ancestors 'none'`), no plugins.
- **Raw files in a sandbox.** They are served with their own policy (`sandbox; default-src 'none'`) and
  `X-Content-Type-Options: nosniff`.
    - HTML, JavaScript and other text files go out as plain text, unknown binary files as
      `application/octet-stream`; images, PDF, audio and video with their type.
    - Paths with `.` or `..` segments are rejected, so a URL cannot leave the repository.
- **Sanitised Markdown.** Rendered HTML passes a fixed list of tags, attributes and URL schemes; CSS classes only as
  Forgejo allows them, so a README cannot cover the interface.
- **Without sign-in** Verzweigt sees what a visitor without login sees. The optional render token is used for Markdown
  alone ([Configuration](configuration.md#markdown-rendering)).
- **Error pages without internals**: details go to the server log, the page says only "Not found", "No access",
  "Too many requests" or "Forgejo unreachable".

## Sign-in

- **Forgejo checks the password.** Verzweigt never sees it: it uses OAuth2 with PKCE and a random `state`, and the
  redirect after sign-in may only point to a page of Verzweigt itself.
- **The token stays on the server.** It lives in a cookie encrypted with AES-256-GCM (key derived from
  `SESSION_SECRET`). Scripts in the page cannot read it, and Verzweigt keeps no session store.
    - The cookie is marked `HttpOnly`, `SameSite=Lax` and, when `PUBLIC_URL` uses HTTPS, `Secure` with the prefix
      `__Host-`, so a neighbouring subdomain cannot plant its own session.
- **Full rights of the person.** Forgejo grants OAuth2 tokens without scopes the access of the signed-in account, as
  in its own interface. Verzweigt asks Forgejo for every action; what the account may not do fails there.
- **No writes from other sites.** Requests that change something are accepted only from Verzweigt's own pages
  (`Sec-Fetch-Site`, otherwise `Origin` compared with `PUBLIC_URL`); a form on another site gets HTTP 403.
- **Private content stays private.** Raw files of a signed-in person are cached only by the browser (`private`,
  `Vary: Cookie`), never by a shared proxy.
- **Signing out** deletes the cookie; the session on Forgejo itself stays, so on a shared computer sign out of
  Forgejo too.

Found a problem? Please report it privately through
[GitHub security advisories](https://github.com/Speicherstadt/verzweigt/security/advisories/new).
