import { describe, expect, it } from "vitest";
import { AVATAR_MAX_BYTES, avatarProblem, changedProfile, type ProfileOptions, parseRedirectUris } from "./account.ts";

const saved: ProfileOptions = {
  fullName: "Alice Example",
  pronouns: "",
  website: "",
  location: "Hamburg",
  description: "",
  hideEmail: false,
  hidePronouns: false,
  hideActivity: false,
};

describe("changedProfile", () => {
  it("keeps only the fields that differ from the saved state", () => {
    expect(changedProfile(saved, saved)).toEqual({});
    expect(changedProfile(saved, { ...saved, location: "Bremen", hideEmail: true })).toEqual({
      location: "Bremen",
      hideEmail: true,
    });
    // Leeren ist eine Änderung, die Forgejo speichern soll
    expect(changedProfile(saved, { ...saved, fullName: "" })).toEqual({ fullName: "" });
  });
});

describe("parseRedirectUris", () => {
  it("takes one address per line, without blanks and duplicates", () => {
    expect(parseRedirectUris(" https://a.example/cb \n\nhttp://127.0.0.1:8080\nhttps://a.example/cb\n")).toEqual([
      "https://a.example/cb",
      "http://127.0.0.1:8080",
    ]);
    expect(parseRedirectUris("  \n ")).toEqual([]);
  });
});

describe("avatarProblem", () => {
  it("accepts the formats Forgejo reads up to 1 MiB", () => {
    expect(avatarProblem({ type: "image/png", size: 1000 })).toBeNull();
    expect(avatarProblem({ type: "image/webp", size: AVATAR_MAX_BYTES })).toBeNull();
    expect(avatarProblem({ type: "image/svg+xml", size: 1000 })).toBe("type");
    expect(avatarProblem({ type: "image/jpeg", size: AVATAR_MAX_BYTES + 1 })).toBe("size");
  });
});
