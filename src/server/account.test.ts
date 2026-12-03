import { describe, expect, it } from "vitest";
import { toBlockedUser, toEmails, toGpgKey, toSettingsOptions } from "./account.ts";

describe("toSettingsOptions", () => {
  it("sends only the changed fields, under Forgejo's names", () => {
    expect(toSettingsOptions({ fullName: "Alice", hideActivity: true })).toEqual({
      full_name: "Alice",
      hide_activity: true,
      pronouns: undefined,
      website: undefined,
      location: undefined,
      description: undefined,
      hide_email: undefined,
      hide_pronouns: undefined,
    });
    // undefined fällt in JSON weg; Forgejo lässt fehlende Felder unverändert
    expect(JSON.parse(JSON.stringify(toSettingsOptions({ location: "" })))).toEqual({ location: "" });
  });
});

describe("toGpgKey", () => {
  it("treats Go's zero time as no expiry", () => {
    const key = toGpgKey({
      id: 3,
      key_id: "0123456789ABCDEF",
      emails: [{ email: "a@example.org", verified: true }],
      can_sign: true,
      created_at: "2026-01-02T03:04:05Z",
      expires_at: "0001-01-01T00:00:00Z",
    });
    expect(key).toMatchObject({ keyId: "0123456789ABCDEF", expiresAt: "", verified: false, canSign: true });
    expect(toGpgKey({ expires_at: "2027-01-01T00:00:00Z" }).expiresAt).toBe("2027-01-01T00:00:00Z");
  });
});

describe("toEmails", () => {
  it("puts the primary address first", () => {
    expect(
      toEmails([
        { email: "b@example.org", verified: false },
        { email: "a@example.org", primary: true, verified: true },
      ]).map((email) => email.email),
    ).toEqual(["a@example.org", "b@example.org"]);
  });
});

describe("toBlockedUser", () => {
  it("names the user from the search, or keeps the ID", () => {
    const entry = { block_id: 7, created_at: "2026-01-01T00:00:00Z" };
    expect(toBlockedUser(entry, { login: "mallory", login_name: "", full_name: "M", avatar_url: "/a" })).toEqual({
      id: 7,
      login: "mallory",
      fullName: "M",
      avatar: "/a",
      blockedAt: "2026-01-01T00:00:00Z",
    });
    expect(toBlockedUser(entry, undefined).login).toBe("#7");
  });
});
