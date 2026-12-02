---
description: Configure Verzweigt with environment variables - Forgejo address, sign-in with Forgejo, Markdown render token, theme and port.
---

# Configuration

Verzweigt reads its settings from environment variables and checks them on the first request. An invalid value stops
the page with an error naming the variable, never its value.

| Variable | Required | Meaning |
| --- | --- | --- |
| `FORGEJO_URL` | yes | Base URL of the Forgejo instance, for example `https://codeberg.org` |
| `PUBLIC_URL` | for sign-in | Address under which visitors reach Verzweigt, for example `https://code.example.org` |
| `SESSION_SECRET` | for sign-in | At least 32 random characters; encrypts the session cookie |
| `FORGEJO_OAUTH_CLIENT_ID`, `FORGEJO_OAUTH_CLIENT_SECRET` | for sign-in | OAuth2 application in Forgejo (see below) |
| `FORGEJO_RENDER_TOKEN` | no | Token with only the scope `read:misc`, so Forgejo renders Markdown itself (see below) |
| `THEME` | no | `neutral` (default) or `speicherstadt`, see [Themes](themes.md) |
| `PORT` | no | Port inside the container, default `3000` |

## Sign-in

With the four sign-in variables set, the sidebar shows **Sign in**. Verzweigt sends the visitor to Forgejo, Forgejo asks
for the password (and the second factor, if set up) and once for permission, then returns to Verzweigt. Signed in,
people see their private repositories, a dashboard, their issues and notifications, and can open, comment on and
close issues, set labels and milestones, star and watch repositories. Without the variables Verzweigt stays read-only
for visitors.

1. In Forgejo, open **Settings → Applications → Manage OAuth2 applications** (an administrator can also use **Site
   administration → Integrations → Applications** for an instance-wide application).
2. Name it `Verzweigt`, set the redirect URI to `PUBLIC_URL` followed by `/auth/callback`, for example
   `https://code.example.org/auth/callback`, and keep **Confidential client** checked.
3. Copy the client ID and the client secret into `FORGEJO_OAUTH_CLIENT_ID` and `FORGEJO_OAUTH_CLIENT_SECRET`.
4. Generate the session secret, for example with `openssl rand -base64 48`, and set it as `SESSION_SECRET`.

Forgejo issues access tokens for one hour; Verzweigt renews them in the background, and a session lasts as long as
Forgejo's refresh token (30 days by default). Changing `SESSION_SECRET` signs everyone out.

Forgejo keeps one grant per account and application, and by default every sign-in or renewal invalidates the
refresh tokens of that account's other sessions. Signing in on a second device therefore signs the first one out
within an hour. To allow several devices, set this in Forgejo's `app.ini` (it makes stolen refresh tokens reusable,
so weigh it):

```ini
[oauth2]
INVALIDATE_REFRESH_TOKENS = false
``` How the session is
protected is in [Security](security.md#sign-in).

## Markdown rendering

Forgejo renders Markdown only for signed-in clients. Without a token Verzweigt renders READMEs and release notes
itself (GitHub-flavoured Markdown) and resolves links and images the way Forgejo does. With a token Forgejo renders
them, so mentions, issue references, emoji and alert boxes look exactly like in Forgejo.

To create the token, sign in to Forgejo with any account (a dedicated one without repositories is best), open
**Settings → Applications → New access token**, choose the permission **misc: Read** and nothing else. The token is
used only for rendering, never to fetch data, so visitors never see what that account can see. It stays on the server.

## Rate limits

For visitors who are not signed in, Verzweigt calls the Forgejo API anonymously; signed in, with their token. Some
public instances limit anonymous requests; Codeberg for example throttles repository search (HTTP 429). Verzweigt then shows a notice instead of
the results, and owner pages fall back to listing the owner's repositories. Against your own Forgejo this does not
happen unless you configured a limit.
