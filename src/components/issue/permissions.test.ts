import { describe, expect, test } from "vitest";
import { canRequestReviews } from "./permissions.ts";

const page = (overrides: { state?: string; merged?: boolean; archived?: boolean; canTriage?: boolean } = {}) => ({
  archived: overrides.archived ?? false,
  canTriage: overrides.canTriage ?? false,
  issue: { author: { login: "alice" }, state: overrides.state ?? "open", merged: overrides.merged ?? false },
});
const viewer = (login: string) => ({ id: 1, login, fullName: login, avatar: "", isAdmin: false });

describe("canRequestReviews", () => {
  test("mit Schreibrecht oder als Autorin am offenen Pull Request", () => {
    expect(canRequestReviews(page({ canTriage: true }), viewer("bob"))).toBe(true);
    expect(canRequestReviews(page(), viewer("alice"))).toBe(true);
    expect(canRequestReviews(page(), viewer("bob"))).toBe(false);
  });

  test("nicht ohne Anmeldung, nicht geschlossen, gemergt oder archiviert", () => {
    expect(canRequestReviews(page({ canTriage: true }), null)).toBe(false);
    expect(canRequestReviews(page({ canTriage: true, state: "closed" }), viewer("bob"))).toBe(false);
    expect(canRequestReviews(page({ canTriage: true, merged: true }), viewer("bob"))).toBe(false);
    expect(canRequestReviews(page({ canTriage: true, archived: true }), viewer("bob"))).toBe(false);
  });
});
