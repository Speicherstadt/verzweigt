import { describe, expect, it } from "vitest";
import { contextUrl, renderLocally, resolveRelative, sanitizeMarkdown } from "./markdown.ts";

const F = "https://git.example.org";

describe("sanitizeMarkdown", () => {
  it("removes scripts, handlers and javascript links", () => {
    const html = sanitizeMarkdown(
      '<p onclick="x()">Hi<script>alert(1)</script><a href="javascript:alert(1)">x</a><iframe src="https://e"></iframe></p>',
      F,
    );
    expect(html).not.toMatch(/script|onclick|javascript|iframe|href/);
    expect(html).toContain("<p>Hi<a");
  });

  it("rewrites Forgejo links and images to Verzweigt", () => {
    const html = sanitizeMarkdown(
      `<p><a href="/acme/app/src/branch/main/docs/a.md">a</a><img src="${F}/acme/app/media/branch/main/logo.png" alt="Logo"></p>`,
      F,
    );
    expect(html).toContain('href="/acme/app/blob/main/docs/a.md"');
    expect(html).toContain('src="/acme/app/raw/main/logo.png"');
    expect(html).toContain('loading="lazy"');
  });

  it("marks external links and keeps task list checkboxes read-only", () => {
    const html = sanitizeMarkdown(
      '<a href="https://example.com">e</a><ul><li><input type="checkbox" checked="">done</li></ul><input type="text" value="x">',
      F,
    );
    expect(html).toContain('rel="noopener noreferrer nofollow"');
    expect(html).toContain('<input type="checkbox" disabled aria-label="☑" checked />');
    expect(html).not.toContain('type="text"');
  });
});

describe("local rendering", () => {
  const base = contextUrl(F, { owner: "acme", repo: "app", ref: "main", path: "docs/index.md" });

  it("builds the same context URL as Forgejo", () => {
    expect(base).toBe(`${F}/acme/app/src/branch/main/docs`);
    expect(contextUrl(F, { owner: "acme", repo: "app" })).toBe(`${F}/acme/app`);
  });

  it("resolves relative links against the folder of the file", () => {
    expect(resolveRelative("guide.md", base)).toBe(`${F}/acme/app/src/branch/main/docs/guide.md`);
    expect(resolveRelative("../README.md", base)).toBe(`${F}/acme/app/src/branch/main/README.md`);
    expect(resolveRelative("https://example.com", base)).toBe("https://example.com");
    expect(resolveRelative("#setup", base)).toBe("#setup");
  });

  it("renders GFM and ends up with Verzweigt links after sanitizing", () => {
    const html = sanitizeMarkdown(
      renderLocally("| a |\n| - |\n| [g](guide.md) |\n\n![l](../logo.png)\n\n- [x] done", base),
      F,
    );
    expect(html).toContain("<table>");
    expect(html).toContain('href="/acme/app/blob/main/docs/guide.md"');
    expect(html).toContain('src="/acme/app/raw/main/logo.png"');
    expect(html).toContain('type="checkbox"');
  });

  it("resolves relative paths in raw HTML against the context", () => {
    const base = "https://forgejo.example/acme/showcase/src/branch/main/docs";
    const html = sanitizeMarkdown(
      '<img src="./assets/logo.svg"><a href="guide.md">g</a><a href="#top">t</a>',
      "https://forgejo.example",
      base,
    );
    expect(html).toContain('src="/acme/showcase/raw/main/docs/assets/logo.svg"');
    expect(html).toContain('href="/acme/showcase/blob/main/docs/guide.md"');
    expect(html).toContain('href="#top"');
  });
});
