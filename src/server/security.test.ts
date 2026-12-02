import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, createNonce, isForeignWrite, RAW_CSP, withSecurityHeaders } from "./security.ts";

describe("content security policy", () => {
  it("allows scripts only with the nonce in production", () => {
    const csp = contentSecurityPolicy("abc", false);
    expect(csp).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
  });

  it("creates a fresh nonce per call", () => {
    expect(createNonce()).not.toBe(createNonce());
    expect(createNonce()).toMatch(/^[A-Za-z0-9+/]{24}$/);
  });

  it("keeps a stricter policy that a raw file response already set", () => {
    const raw = new Response("x", { headers: { "content-security-policy": RAW_CSP } });
    const page = new Response("x");
    expect(withSecurityHeaders(raw, "n", false).headers.get("content-security-policy")).toBe(RAW_CSP);
    expect(withSecurityHeaders(page, "n", false).headers.get("content-security-policy")).toContain("nonce-n");
    expect(withSecurityHeaders(page, "n", false).headers.get("x-content-type-options")).toBe("nosniff");
  });
});

describe("isForeignWrite", () => {
  const post = (headers: Record<string, string>, method = "POST") =>
    new Request("http://localhost:3000/_serverFn/x", { method, headers });
  const PUBLIC = "https://code.example.org";

  it("lässt Lesen immer durch", () => {
    expect(isForeignWrite(post({ "sec-fetch-site": "cross-site" }, "GET"), PUBLIC)).toBe(false);
  });

  it("lehnt Schreiben von fremden Seiten und Nachbar-Subdomains ab", () => {
    expect(isForeignWrite(post({ "sec-fetch-site": "cross-site" }), PUBLIC)).toBe(true);
    expect(isForeignWrite(post({ "sec-fetch-site": "same-site" }), PUBLIC)).toBe(true);
    expect(isForeignWrite(post({ "sec-fetch-site": "same-origin" }), PUBLIC)).toBe(false);
  });

  it("vergleicht ohne Sec-Fetch-Site den Origin mit PUBLIC_URL", () => {
    expect(isForeignWrite(post({ origin: "https://evil.example" }), PUBLIC)).toBe(true);
    expect(isForeignWrite(post({ origin: PUBLIC }), PUBLIC)).toBe(false);
    expect(isForeignWrite(post({}), PUBLIC)).toBe(false);
  });
});
