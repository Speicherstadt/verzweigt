import { describe, expect, it } from "vitest";
import { EMPTY_BRANCH_RULE } from "../lib/repo-settings.ts";
import {
  settingsFailure,
  toBranchProtectionOption,
  toBranchRule,
  toCollaborator,
  toEditRepoOption,
  toRepoOptions,
} from "./settings.ts";

const body = (message: string) => JSON.stringify({ message, url: "http://forgejo/api/swagger" });

describe("settingsFailure", () => {
  it("maps Forgejo's messages to own reasons", () => {
    // routers/api/v1/repo/repo.go, updateBasicProperties
    expect(settingsFailure(422, body("repository already exists [uname: alice, name: app]"))).toBe("name_taken");
    expect(settingsFailure(422, body("name is reserved [name: api]"))).toBe("name_invalid");
    expect(settingsFailure(422, body("name pattern is not allowed [pattern: *.git]"))).toBe("name_invalid");
    expect(settingsFailure(422, body("repo is a mirror, cannot archive/un-archive"))).toBe("mirror");
    // collaborators.go, key.go, branch.go
    expect(settingsFailure(422, body("user does not exist [uid: 0, name: nobody]"))).toBe("user_not_found");
    expect(settingsFailure(422, body("team does not exist [org_id 3, team_id 0, name: x]"))).toBe("team_not_found");
    expect(settingsFailure(422, body("Invalid key content: extractTypeFromBase64Key: invalid key format"))).toBe(
      "key_invalid",
    );
    expect(settingsFailure(422, body("This key has already been added to this repository"))).toBe("key_exists");
    expect(settingsFailure(422, body("A key with the same name already exists"))).toBe("key_title_taken");
    expect(settingsFailure(403, body("Branch protection already exist"))).toBe("rule_exists");
    expect(settingsFailure(403, body("Tag protection already exist"))).toBe("rule_exists");
    // action.go: Secrets und Variablen
    expect(settingsFailure(400, body("invalid secret name"))).toBe("name_invalid");
    expect(settingsFailure(409, body("variable name TOKEN already exists"))).toBe("name_taken");
    // mirror.go und repo.go: Mirrors
    expect(settingsFailure(400, body("Invalid Url "))).toBe("url_invalid");
    expect(settingsFailure(400, body("The URL contains credentials"))).toBe("url_invalid");
    expect(settingsFailure(400, body('time: invalid duration "soon"'))).toBe("interval_invalid");
    expect(settingsFailure(400, body(""))).toBe("invalid");
    expect(settingsFailure(401, body("Permission denied"))).toBe("address_blocked");
    expect(settingsFailure(422, body("invalid mirror interval: 1m0s is below minimum interval: 10m0s"))).toBe(
      "interval_invalid",
    );
    // utils/hook.go: Webhooks
    expect(settingsFailure(422, body("Invalid url"))).toBe("url_invalid");
    // transfer.go
    expect(settingsFailure(404, body("The new owner does not exist or cannot be found"))).toBe("user_not_found");
    expect(settingsFailure(409, body("repository is already being transferred [uname: a, name: b]"))).toBe(
      "transfer_pending",
    );
    expect(settingsFailure(403, body("user is blocked by the poster or repository owner"))).toBe("blocked");
    // user/email.go und user/gpg_key.go: eigenes Konto
    expect(settingsFailure(422, body("Email address has been used: a@example.org"))).toBe("email_taken");
    expect(settingsFailure(422, body('Email address "nope" invalid'))).toBe("email_invalid");
    expect(settingsFailure(422, body("public key already exists [key_id: 0123456789ABCDEF]"))).toBe("key_exists");
    expect(settingsFailure(422, body("failed to parse gpg key openpgp: invalid data"))).toBe("gpg_key_invalid");
    expect(settingsFailure(404, body("None of the emails attached to the GPG key could be found."))).toBe(
      "gpg_email_missing",
    );
    expect(
      settingsFailure(422, body("The provided GPG key, signature and token do not match or token is out of date.")),
    ).toBe("signature_invalid");
    expect(settingsFailure(422, body("acme is an organization not a user"))).toBe("user_not_found");
  });

  it("falls back to the status for everything else", () => {
    expect(settingsFailure(403, body("reqAdmin"))).toBe("forbidden");
    expect(settingsFailure(404, "")).toBe("not_found");
    expect(settingsFailure(423, body("acme/app is archived"))).toBe("archived");
    expect(settingsFailure(422, body("something new"))).toBe("unknown");
    expect(settingsFailure(500, "not json")).toBe("unknown");
  });
});

describe("toEditRepoOption", () => {
  it("renames the fields to EditRepoOption and leaves the rest out", () => {
    expect(toEditRepoOption({ hasPulls: false, allowRebaseMerge: true, defaultMergeStyle: "squash" })).toEqual({
      has_pull_requests: false,
      allow_rebase_explicit: true,
      default_merge_style: "squash",
    });
  });
});

describe("toRepoOptions", () => {
  it("falls back to a known merge style", () => {
    expect(toRepoOptions({ default_merge_style: "manual" }).defaultMergeStyle).toBe("merge");
    expect(toRepoOptions({ default_update_style: "rebase" }).defaultUpdateStyle).toBe("rebase");
  });
});

describe("toCollaborator", () => {
  it("shows the owner as admin", () => {
    expect(toCollaborator({ login: "alice", login_name: "" }, "owner").permission).toBe("admin");
    expect(toCollaborator({ login: "bob", login_name: "" }, "write").permission).toBe("write");
    expect(toCollaborator({ login: "carol", login_name: "" }, undefined).permission).toBe("read");
  });
});

describe("branch rules", () => {
  it("reads the push mode from the two switches", () => {
    expect(toBranchRule({ rule_name: "main", enable_push: false }).pushMode).toBe("none");
    expect(toBranchRule({ rule_name: "main", enable_push: true }).pushMode).toBe("all");
    expect(toBranchRule({ branch_name: "old", enable_push: true, enable_push_whitelist: true })).toMatchObject({
      name: "old",
      pushMode: "list",
    });
  });

  it("sends lists only with their switch", () => {
    const option = toBranchProtectionOption({
      ...EMPTY_BRANCH_RULE,
      pushMode: "all",
      pushUsers: ["alice"],
      pushDeployKeys: true,
      statusCheckContexts: ["ci/*"],
    });
    expect(option).toMatchObject({
      enable_push: true,
      enable_push_whitelist: false,
      push_whitelist_usernames: [],
      push_whitelist_deploy_keys: false,
      enable_status_check: false,
      status_check_contexts: [],
    });
    expect(
      toBranchProtectionOption({ ...EMPTY_BRANCH_RULE, pushMode: "list", pushUsers: ["alice"], pushDeployKeys: true }),
    ).toMatchObject({
      enable_push_whitelist: true,
      push_whitelist_usernames: ["alice"],
      push_whitelist_deploy_keys: true,
    });
  });
});
