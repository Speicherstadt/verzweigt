import { describe, expect, it } from "vitest";
import { loginConfig, parseConfig } from "./config.ts";

const BASE = { FORGEJO_URL: "https://git.example.org" };
const LOGIN = {
  PUBLIC_URL: "https://code.example.org/",
  SESSION_SECRET: "s".repeat(32),
  FORGEJO_OAUTH_CLIENT_ID: "cid",
  FORGEJO_OAUTH_CLIENT_SECRET: "cs",
};

describe("loginConfig", () => {
  it("ist eingerichtet, wenn alle vier Variablen gesetzt sind", () => {
    expect(loginConfig(parseConfig({ ...BASE, ...LOGIN }))).toEqual({
      publicUrl: "https://code.example.org",
      secret: "s".repeat(32),
      clientId: "cid",
      clientSecret: "cs",
    });
  });

  it("bleibt aus, wenn eine fehlt", () => {
    for (const name of Object.keys(LOGIN)) {
      const env: Record<string, string> = { ...BASE, ...LOGIN };
      delete env[name];
      expect(loginConfig(parseConfig(env))).toBeNull();
    }
  });

  it("lehnt ein zu kurzes Geheimnis ab und nennt nur den Namen", () => {
    expect(() => parseConfig({ ...BASE, ...LOGIN, SESSION_SECRET: "kurz-und-geheim" })).toThrow(
      "Invalid configuration: SESSION_SECRET",
    );
  });
});
