import { describe, expect, it } from "vitest";
import { groupReactions, reactionCommentIds, reactionEmoji, reactionNames } from "./reactions.ts";

const ALLOWED = ["+1", "-1", "laugh", "hooray", "confused", "heart", "rocket", "eyes"];

describe("groupReactions", () => {
  it("zählt je Art in der Reihenfolge der erlaubten Liste und markiert die eigene", () => {
    const groups = groupReactions(
      [
        { content: "heart", login: "bob" },
        { content: "+1", login: "bob" },
        { content: "+1", login: "alice" },
      ],
      ALLOWED,
      "alice",
    );
    expect(groups).toEqual([
      { content: "+1", count: 2, logins: ["bob", "alice"], mine: true },
      { content: "heart", count: 1, logins: ["bob"], mine: false },
    ]);
  });

  it("ohne Anmeldung ist keine Reaktion die eigene; unbekannte Arten stehen hinten", () => {
    const groups = groupReactions(
      [
        { content: "gitea", login: "bob" },
        { content: "eyes", login: "bob" },
      ],
      ALLOWED,
      null,
    );
    expect(groups.map((group) => [group.content, group.mine])).toEqual([
      ["eyes", false],
      ["gitea", false],
    ]);
  });

  it("ohne Reaktionen eine leere Liste", () => {
    expect(groupReactions([], ALLOWED, "alice")).toEqual([]);
  });
});

describe("reactionEmoji", () => {
  it("zeigt bekannte Namen als Zeichen und andere als :name:", () => {
    expect(reactionEmoji("+1")).toBe("👍");
    expect(reactionEmoji("gitea")).toBe(":gitea:");
  });
});

describe("reactionNames", () => {
  it("nennt höchstens zehn Personen und zählt den Rest", () => {
    const logins = Array.from({ length: 12 }, (_, index) => `user${index}`);
    expect(reactionNames(logins)).toEqual({ names: logins.slice(0, 10).join(", "), more: 2 });
    expect(reactionNames(["alice"])).toEqual({ names: "alice", more: 0 });
  });
});

describe("reactionCommentIds", () => {
  it("nimmt nur Kommentare, die letzten bis zur Grenze", () => {
    const items = [
      { id: 1, kind: "comment" },
      { id: 2, kind: "label" },
      { id: 3, kind: "comment" },
      { id: 4, kind: "review" },
      { id: 5, kind: "comment" },
    ];
    expect(reactionCommentIds(items, 2)).toEqual([3, 5]);
    expect(reactionCommentIds(items, 10)).toEqual([1, 3, 5]);
  });
});
