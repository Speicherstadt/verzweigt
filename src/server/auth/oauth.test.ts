import { describe, expect, it } from "vitest";
import { authorizeUrl, codeChallenge, safeRedirect, toTokens } from "./oauth.ts";

const LOGIN = { publicUrl: "https://code.example.org", secret: "s".repeat(32), clientId: "cid", clientSecret: "cs" };

describe("codeChallenge", () => {
  it("rechnet S256 wie im Beispiel aus RFC 7636, Anhang B", async () => {
    expect(await codeChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe(
      "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    );
  });
});

describe("authorizeUrl", () => {
  it("schickt zur Anmeldeseite von Forgejo mit PKCE und Rückweg", () => {
    const url = new URL(authorizeUrl("https://git.example.org", LOGIN, "st", "ch"));
    expect(url.origin + url.pathname).toBe("https://git.example.org/login/oauth/authorize");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: "cid",
      redirect_uri: "https://code.example.org/auth/callback",
      response_type: "code",
      state: "st",
      code_challenge: "ch",
      code_challenge_method: "S256",
    });
  });
});

describe("safeRedirect", () => {
  it("lässt Pfade auf Verzweigt durch", () => {
    expect(safeRedirect("/acme/showcase?tab=1")).toBe("/acme/showcase?tab=1");
  });

  it("macht fremde Ziele zur Startseite", () => {
    for (const target of [null, undefined, "", "https://evil.example", "//evil.example", "/\\evil.example", "evil"])
      expect(safeRedirect(target)).toBe("/");
  });
});

describe("toTokens", () => {
  it("rechnet den Ablauf aus expires_in", () => {
    expect(toTokens({ access_token: "a", refresh_token: "r", expires_in: 3600 }, 1000)).toEqual({
      accessToken: "a",
      refreshToken: "r",
      expiresAt: 3_601_000,
    });
  });

  it("lehnt eine Antwort ohne Tokens ab", () => {
    expect(toTokens({ access_token: "a" }, 0)).toBeNull();
    expect(toTokens({}, 0)).toBeNull();
  });
});
