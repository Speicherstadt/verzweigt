import { ADMIN } from "./forgejo.ts";
import { FORGEJO_URL } from "./ports.ts";
import type { Api } from "./seed.ts";

/** Aufrufe an das Forgejo der Tests als Administrator (Basic Auth), mit `sudo` im Namen dieser Person */
export function api(sudo?: string): Api {
  const basic = `Basic ${Buffer.from(`${ADMIN.username}:${ADMIN.password}`).toString("base64")}`;
  return async (method, path, body) => {
    const response = await fetch(`${FORGEJO_URL}/api/v1${path}`, {
      method,
      headers: { Authorization: basic, "Content-Type": "application/json", ...(sudo ? { Sudo: sudo } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as never;
  };
}
