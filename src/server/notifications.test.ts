import { describe, expect, it } from "vitest";
import { subjectNumber, toNotification } from "./notifications.ts";

describe("subjectNumber", () => {
  it("liest die Nummer aus Issue- und PR-Adressen", () => {
    expect(subjectNumber("http://forgejo/api/v1/repos/alice/demo/issues/5")).toBe(5);
    expect(subjectNumber("http://forgejo/api/v1/repos/alice/demo/pulls/12")).toBe(12);
  });

  it("gibt null für Commits und andere Adressen", () => {
    expect(subjectNumber("http://forgejo/api/v1/repos/alice/demo/commits/abc")).toBeNull();
    expect(subjectNumber("")).toBeNull();
  });
});

describe("toNotification", () => {
  it("übersetzt einen Thread zu einem Issue", () => {
    expect(
      toNotification({
        id: 3,
        unread: true,
        pinned: false,
        updated_at: "2026-01-01T00:00:00Z",
        repository: { name: "demo", owner: { login: "alice", login_name: "" } },
        subject: { type: "Issue", title: "Bug", state: "open", url: "http://f/api/v1/repos/alice/demo/issues/7" },
      }),
    ).toEqual({
      id: 3,
      unread: true,
      pinned: false,
      type: "issue",
      title: "Bug",
      state: "open",
      owner: "alice",
      repo: "demo",
      number: 7,
      updatedAt: "2026-01-01T00:00:00Z",
    });
  });

  it("hat bei Commits keine Nummer und fällt bei unbekanntem Typ auf das Repo zurück", () => {
    const commit = toNotification({ subject: { type: "Commit", url: "http://f/api/v1/repos/a/b/issues/1" } });
    expect(commit.type).toBe("commit");
    expect(commit.number).toBeNull();
    expect(toNotification({ subject: { type: "Unbekannt" } }).type).toBe("repository");
  });
});
