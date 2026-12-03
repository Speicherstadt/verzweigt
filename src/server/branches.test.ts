import { describe, expect, test } from "vitest";
import { branchFailure, reviewerCandidates, reviewRequestFailure, toBranchRow } from "./branches.ts";

describe("toBranchRow", () => {
  test("erste Zeile der Nachricht, Autor, Standard und Schutz", () => {
    const row = toBranchRow(
      {
        name: "main",
        protected: true,
        commit: {
          id: "abc",
          message: "Add feature\n\nLonger text",
          timestamp: "2026-01-02T03:04:05Z",
          author: { name: "Alice", username: "alice" },
        },
      },
      "main",
    );
    expect(row).toEqual({
      name: "main",
      sha: "abc",
      message: "Add feature",
      author: "alice",
      date: "2026-01-02T03:04:05Z",
      isDefault: true,
      protected: true,
    });
  });

  test("ohne Konto der Name aus dem Commit, ohne Commit leer", () => {
    expect(toBranchRow({ name: "x", commit: { author: { name: "Bob" } } }, "main")).toMatchObject({
      author: "Bob",
      isDefault: false,
      protected: false,
    });
    expect(toBranchRow({ name: "y" }, "main")).toMatchObject({ sha: "", message: "", author: "", date: "" });
  });
});

describe("branchFailure", () => {
  test("Meldungen aus CreateBranch und DeleteBranch", () => {
    expect(branchFailure(409, '{"message":"The branch already exists."}')).toBe("exists");
    expect(branchFailure(422, '[{"fieldNames":["BranchName"]}]')).toBe("name_invalid");
    expect(branchFailure(403, '{"message":"can not delete default branch"}')).toBe("default");
    expect(branchFailure(403, '{"message":"branch protected"}')).toBe("protected");
    expect(branchFailure(403, '{"message":"Git Repository is a mirror."}')).toBe("mirror");
    expect(branchFailure(403, '{"message":"user should have a permission to write to a repo"}')).toBe("forbidden");
    expect(branchFailure(423, '{"message":"repo is archived"}')).toBe("archived");
    expect(branchFailure(404, '{"message":"The old branch does not exist"}')).toBe("ref_not_found");
    expect(branchFailure(404, '{"message":"branch does not exist"}')).toBe("not_found");
    expect(branchFailure(500, "")).toBe("unknown");
  });
});

describe("reviewerCandidates", () => {
  test("ohne Autorin und ohne leere Logins, nach Login sortiert", () => {
    const user = (login: string, avatar = "") => ({ login, login_name: "", avatar_url: avatar });
    const users = [user("carol"), user("alice"), user(""), user("bob", "/b")];
    expect(reviewerCandidates(users, "alice")).toEqual([
      { login: "bob", avatar: "/b" },
      { login: "carol", avatar: "" },
    ]);
  });
});

describe("reviewRequestFailure", () => {
  test("Meldungen aus apiReviewRequest", () => {
    expect(reviewRequestFailure(422, '{"message":"Doer can\'t choose reviewer [user_id: 2, repo_id: 3]"}')).toBe(
      "not_valid",
    );
    expect(reviewRequestFailure(403, '{"message":"cannot request a re-review on a closed or merged PR"}')).toBe(
      "closed",
    );
    expect(reviewRequestFailure(403, '{"message":"permission reduction prevented review request change"}')).toBe(
      "forbidden",
    );
    expect(reviewRequestFailure(404, '{"message":"User \'x\' not exist"}')).toBe("not_found");
    expect(reviewRequestFailure(502, "")).toBe("unknown");
  });
});
