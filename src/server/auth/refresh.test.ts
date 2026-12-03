import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { seal } from "./seal.ts";

/** Erneuern der Sitzung und Rückweg der Anmeldung, mit gestelltem fetch statt Forgejo */

const jar: { cookie?: string; deleted: string[]; set: string[] } = { deleted: [], set: [] };
let request = new Request("https://verzweigt.example/");
vi.mock("@tanstack/react-start/server", () => ({
  getRequest: () => request,
  getCookie: () => jar.cookie,
  setCookie: (name: string) => jar.set.push(name),
  deleteCookie: (name: string) => jar.deleted.push(name),
}));

const ENV = {
  FORGEJO_URL: "https://forgejo.example",
  PUBLIC_URL: "https://verzweigt.example",
  SESSION_SECRET: "s".repeat(32),
  FORGEJO_OAUTH_CLIENT_ID: "c",
  FORGEJO_OAUTH_CLIENT_SECRET: "x",
};
const VIEWER = { id: 1, login: "alice", fullName: "", avatar: "", isAdmin: false };

let refreshToken = 0;
async function expiredSession() {
  refreshToken += 1;
  request = new Request("https://verzweigt.example/");
  jar.cookie = await seal(
    { accessToken: "a", refreshToken: `r${refreshToken}`, expiresAt: Date.now() - 1000, viewer: VIEWER },
    ENV.SESSION_SECRET,
    "session",
  );
}

beforeEach(() => {
  for (const [key, value] of Object.entries(ENV)) vi.stubEnv(key, value);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  jar.deleted = [];
  jar.set = [];
});

describe("currentSession beim Erneuern", () => {
  it("behält das Cookie, wenn Forgejo nicht erreichbar ist, und versucht es bei der nächsten Anfrage neu", async () => {
    await expiredSession();
    const fetch = vi.fn(() => Promise.reject(new DOMException("The operation timed out.", "TimeoutError")));
    vi.stubGlobal("fetch", fetch);
    const { currentSession } = await import("./session.ts");
    expect(await currentSession()).toBeNull();
    expect(jar.deleted).toEqual([]);

    request = new Request("https://verzweigt.example/");
    fetch.mockImplementation(
      () => Promise.resolve(Response.json({ access_token: "b", refresh_token: "r-neu", expires_in: 3600 })) as never,
    );
    expect((await currentSession())?.accessToken).toBe("b");
    expect(jar.set).toEqual(["__Host-verzweigt_session"]);
  });

  it("behält das Cookie auch bei 5xx", async () => {
    await expiredSession();
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("down", { status: 503 })));
    const { currentSession } = await import("./session.ts");
    expect(await currentSession()).toBeNull();
    expect(jar.deleted).toEqual([]);
  });

  it("löscht das Cookie, wenn Forgejo das Refresh Token ablehnt", async () => {
    await expiredSession();
    vi.stubGlobal("fetch", () => Promise.resolve(Response.json({ error: "unauthorized_client" }, { status: 400 })));
    const { currentSession } = await import("./session.ts");
    expect(await currentSession()).toBeNull();
    expect(jar.deleted).toEqual(["__Host-verzweigt_session"]);
  });
});

describe("finishLogin", () => {
  it("leitet zurück statt zu werfen, wenn GET /user nach dem Tausch scheitert", async () => {
    const flow = await seal({ state: "st", verifier: "v", redirect: "/x" }, ENV.SESSION_SECRET, "oauth");
    vi.stubGlobal("fetch", (url: string) =>
      String(url).endsWith("/login/oauth/access_token")
        ? Promise.resolve(Response.json({ access_token: "a", refresh_token: "r", expires_in: 3600 }))
        : Promise.reject(new DOMException("The operation timed out.", "TimeoutError")),
    );
    const { finishLogin } = await import("./routes.ts");
    const response = await finishLogin(
      new Request("https://verzweigt.example/auth/callback?code=c&state=st", {
        headers: { cookie: `__Host-verzweigt_oauth=${flow}` },
      }),
    );
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/x");
    expect(response.headers.get("set-cookie")).not.toContain("verzweigt_session");
  });
});
