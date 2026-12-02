---
description: Configure Verzweigt with environment variables - Forgejo address, Markdown render token, theme and port.
---

# Configuration

Verzweigt reads its settings from environment variables and checks them on the first request. An invalid value stops
the page with an error naming the variable, never its value.

| Variable | Required | Meaning |
| --- | --- | --- |
| `FORGEJO_URL` | yes | Base URL of the Forgejo instance, for example `https://codeberg.org` |
| `FORGEJO_RENDER_TOKEN` | no | Token with only the scope `read:misc`, so Forgejo renders Markdown itself (see below) |
| `THEME` | no | `neutral` (default) or `speicherstadt`, see [Themes](themes.md) |
| `PORT` | no | Port inside the container, default `3000` |

## Markdown rendering

Forgejo renders Markdown only for signed-in clients. Without a token Verzweigt renders READMEs and release notes
itself (GitHub-flavoured Markdown) and resolves links and images the way Forgejo does. With a token Forgejo renders
them, so mentions, issue references, emoji and alert boxes look exactly like in Forgejo.

To create the token, sign in to Forgejo with any account (a dedicated one without repositories is best), open
**Settings → Applications → Generate new token**, choose the permission **misc: Read** and nothing else. The token is
used only for rendering, never to fetch data, so visitors never see what that account can see. It stays on the server.

## Rate limits

Verzweigt calls the Forgejo API anonymously, like a visitor without login. Some public instances limit anonymous
requests from data centres; Codeberg for example throttles repository search. Verzweigt then shows a notice instead of
the results, and owner pages fall back to listing the owner's repositories. Against your own Forgejo this does not
happen unless you configured a limit.
