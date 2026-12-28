---
title: Install with Docker, Compose or Podman
description: Install Verzweigt with Docker, Docker Compose or a Podman Quadlet, behind a reverse proxy with HTTPS, on amd64 and arm64.
---

# Installation

Verzweigt is a single container, `tristanteu/verzweigt` on Docker Hub (also `ghcr.io/speicherstadt/verzweigt`), for
amd64 and arm64. It needs no database and no volume; the only required setting is the address of your Forgejo.

## Docker

```bash
docker run -d --name verzweigt -p 3000:3000 \
  -e FORGEJO_URL=https://git.example.org \
  --read-only --cap-drop ALL --security-opt no-new-privileges \
  tristanteu/verzweigt
```

## Docker Compose

Save [`deploy/compose.yml`](https://github.com/Speicherstadt/verzweigt/blob/main/deploy/compose.yml), set
`FORGEJO_URL` and start it:

```bash
docker compose up -d
```

## Podman Quadlet

Copy [`deploy/verzweigt.container`](https://github.com/Speicherstadt/verzweigt/blob/main/deploy/verzweigt.container)
to `~/.config/containers/systemd/` (or `/etc/containers/systemd/` for a system service), set `FORGEJO_URL`, then:

```bash
systemctl --user daemon-reload
systemctl --user start verzweigt
```

`AutoUpdate=registry` in the file lets `podman auto-update` pull new releases.

## Behind a reverse proxy

Verzweigt speaks plain HTTP on port 3000 and is meant to run behind a proxy that terminates TLS. With Caddy:

```caddy
code.example.org {
	reverse_proxy localhost:3000
}
```

Verzweigt sets its own security headers (Content Security Policy, `X-Frame-Options`, `nosniff`); the proxy should
pass them through unchanged.

## Health check

`GET /healthz` answers `200` while the server runs; the image uses it as its `HEALTHCHECK`. It does not ask Forgejo,
so a Forgejo outage shows on the pages ("Forgejo unreachable"), not in the health check.

## Updates

Pull the new image and recreate the container (`docker compose pull && docker compose up -d`). Verzweigt keeps no
state, so there is nothing to migrate or back up. Tags: `latest`, `x.y` and `x.y.z`; release candidates are `next`.
