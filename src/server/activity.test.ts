import { describe, expect, it } from "vitest";
import { issueInfos, plainText, pushCommits, toActivity } from "./activity.ts";

describe("issueInfos", () => {
  it("liest das JSON-Array neuer Einträge, auch mit „|“ im Titel", () => {
    expect(issueInfos('["3","Fix a | b"]')).toEqual(["3", "Fix a | b"]);
  });

  it("liest ältere Einträge mit „|“", () => {
    expect(issueInfos("3|Title")).toEqual(["3", "Title"]);
    expect(issueInfos("3|alice|Looks good | ship")).toEqual(["3", "alice", "Looks good | ship"]);
  });
});

describe("pushCommits", () => {
  it("nimmt höchstens drei Commits mit der ersten Zeile", () => {
    const content = JSON.stringify({
      Commits: [1, 2, 3, 4].map((n) => ({ Sha1: `sha${n}`, Message: `Commit ${n}\n\nBody` })),
    });
    expect(pushCommits(content)).toEqual([
      { sha: "sha1", message: "Commit 1" },
      { sha: "sha2", message: "Commit 2" },
      { sha: "sha3", message: "Commit 3" },
    ]);
  });

  it("gibt bei kaputtem Inhalt nichts zurück", () => {
    expect(pushCommits("kein json")).toEqual([]);
  });
});

describe("toActivity", () => {
  const base = {
    id: 7,
    act_user: { login: "alice", login_name: "", avatar_url: "https://git.example.org/avatars/a" },
    repo: { name: "showcase", owner: { login: "acme", login_name: "" } },
    created: "2026-12-01T10:00:00Z",
  };

  it("übersetzt einen Push mit Branch und Commits", () => {
    const activity = toActivity({
      ...base,
      op_type: "commit_repo",
      ref_name: "refs/heads/main",
      content: JSON.stringify({ Commits: [{ Sha1: "abc", Message: "Add readme" }] }),
    });
    expect(activity).toMatchObject({ op: "commit_repo", owner: "acme", repo: "showcase", ref: "main" });
    expect(activity.commits).toEqual([{ sha: "abc", message: "Add readme" }]);
  });

  it("übersetzt ein neues Issue mit Nummer und Titel", () => {
    expect(toActivity({ ...base, op_type: "create_issue", content: '["12","Crash on start"]' })).toMatchObject({
      op: "create_issue",
      number: 12,
      text: "Crash on start",
    });
  });

  it("nimmt bei einer Zustimmung den Kommentar statt des Namens", () => {
    const activity = toActivity({ ...base, op_type: "approve_pull_request", content: '["4","bob","LGTM"]' });
    expect(activity).toMatchObject({ number: 4, text: "LGTM" });
  });

  it("macht unbekannte Arten zu „other“", () => {
    expect(toActivity({ ...base, op_type: "mirror_sync_push" }).op).toBe("other");
  });
});

describe("plainText", () => {
  it("zeigt Markdown aus Kommentaren als Klartext", () => {
    expect(plainText("First **comment** with `code`, _emphasis_ and a [link](https://example.org)")).toBe(
      "First comment with code, emphasis and a link",
    );
    expect(plainText("## Title\n\n> quoted\n- item\n![logo](logo.png)")).toBe("Title quoted item logo");
  });

  it("lässt einzelne Sternchen und Unterstriche in Wörtern stehen", () => {
    expect(plainText("2 * 3 = snake_case_name")).toBe("2 * 3 = snake_case_name");
  });
});
