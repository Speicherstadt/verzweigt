import { describe, expect, it } from "vitest";
import { cookieName, cookieOptions, needsRefresh } from "./session.ts";

const LOGIN = { publicUrl: "https://code.example.org", secret: "s".repeat(32), clientId: "c", clientSecret: "x" };

describe("needsRefresh", () => {
  const tokens = { accessToken: "a", refreshToken: "r", expiresAt: 1_000_000 };

  it("erneuert eine Minute vor Ablauf", () => {
    expect(needsRefresh(tokens, 1_000_000 - 61_000)).toBe(false);
    expect(needsRefresh(tokens, 1_000_000 - 60_000)).toBe(true);
    expect(needsRefresh(tokens, 2_000_000)).toBe(true);
  });
});

describe("cookieOptions", () => {
  it("setzt das Cookie nur für den Server und über HTTPS secure", () => {
    expect(cookieOptions(LOGIN, 10)).toEqual({ httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 10 });
  });

  it("lässt secure weg, wenn Verzweigt nur über http erreichbar ist (lokal)", () => {
    expect(cookieOptions({ ...LOGIN, publicUrl: "http://localhost:3000" }, 10).secure).toBe(false);
  });
});

describe("cookieName", () => {
  it("nutzt über HTTPS das Präfix __Host-, lokal über http nicht (Browser verlangen dafür Secure)", () => {
    expect(cookieName(LOGIN, "verzweigt_session")).toBe("__Host-verzweigt_session");
    expect(cookieName({ ...LOGIN, publicUrl: "http://localhost:3000" }, "verzweigt_session")).toBe("verzweigt_session");
  });
});
