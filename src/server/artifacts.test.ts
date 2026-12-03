import { describe, expect, it } from "vitest";
import { artifactFileName, artifactId, serveArtifact } from "./artifacts.ts";

describe("artifactId", () => {
  it("takes only a positive whole number", () => {
    expect(artifactId("42")).toBe(42);
    for (const value of ["0", "042", "-1", "1.5", "1e3", "..", "1/zip", "%2e%2e", "", "99999999999999999"])
      expect(artifactId(value)).toBeNull();
  });
});

describe("artifactFileName", () => {
  it("adds .zip like Forgejo and never yields a path", () => {
    expect(artifactFileName("report")).toBe("report.zip");
    expect(artifactFileName("a/b")).toBe("a_b.zip");
    expect(artifactFileName("")).toBe("artifact.zip");
  });
});

describe("serveArtifact", () => {
  it("answers 404 before asking Forgejo for a bad id or a dot segment", async () => {
    expect((await serveArtifact("acme", "app", "../1")).status).toBe(404);
    expect((await serveArtifact("..", "app", "1")).status).toBe(404);
    expect((await serveArtifact("acme", "%2e%2e", "1")).status).toBe(404);
  });
});
