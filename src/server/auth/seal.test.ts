import { describe, expect, it } from "vitest";
import { seal, unseal } from "./seal.ts";

const SECRET = "a".repeat(32);

describe("seal", () => {
  it("gibt den Wert mit demselben Geheimnis und Zweck zurück", async () => {
    const sealed = await seal({ token: "abc", n: 1 }, SECRET, "session");
    expect(await unseal(sealed, SECRET, "session")).toEqual({ token: "abc", n: 1 });
  });

  it("verrät den Inhalt nicht", async () => {
    const sealed = await seal({ token: "geheimes-token" }, SECRET, "session");
    expect(sealed).not.toContain("geheimes");
    expect(atob(sealed.split(".")[2]?.replaceAll("-", "+").replaceAll("_", "/") ?? "")).not.toContain("geheimes");
  });

  it("lehnt ein anderes Geheimnis und einen anderen Zweck ab", async () => {
    const sealed = await seal({ token: "abc" }, SECRET, "session");
    expect(await unseal(sealed, "b".repeat(32), "session")).toBeNull();
    expect(await unseal(sealed, SECRET, "oauth")).toBeNull();
  });

  it("lehnt veränderte und kaputte Werte ab", async () => {
    const sealed = await seal({ token: "abc" }, SECRET, "session");
    const [version, iv, data] = sealed.split(".");
    // Das vorletzte Zeichen ersetzen, durch eines, das es sicher nicht schon ist
    const flipped = `${data?.slice(0, -2)}${data?.at(-2) === "A" ? "B" : "A"}${data?.slice(-1)}`;
    expect(await unseal(`${version}.${iv}.${flipped}`, SECRET, "session")).toBeNull();
    for (const broken of [undefined, "", "v1", "v2.a.b", "v1.!!.??", `${sealed}.extra`])
      expect(await unseal(broken, SECRET, "session")).toBeNull();
  });
});
