import { describe, expect, it } from "vitest";
import { serveReleaseAsset, uploadReleaseAsset } from "./release-assets.ts";

describe("serveReleaseAsset", () => {
  it("answers 404 before asking Forgejo for a bad id or a dot segment", async () => {
    expect((await serveReleaseAsset("acme", "app", "1", "../2")).status).toBe(404);
    expect((await serveReleaseAsset("acme", "app", "x", "2")).status).toBe(404);
    expect((await serveReleaseAsset("..", "app", "1", "2")).status).toBe(404);
    expect((await serveReleaseAsset("acme", "%2e%2e", "1", "2")).status).toBe(404);
  });
});

describe("uploadReleaseAsset", () => {
  it("answers 404 before asking Forgejo for a bad release id or a dot segment", async () => {
    const request = new Request("http://localhost/acme/app/releases/1/upload?name=a", { method: "POST", body: "a" });
    for (const [owner, repo, release] of [
      ["acme", "app", "0"],
      ["acme", "app", "1/x"],
      ["..", "app", "1"],
    ] as const) {
      const response = await uploadReleaseAsset(request, owner, repo, release);
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ ok: false, reason: "not_found" });
    }
  });
});
