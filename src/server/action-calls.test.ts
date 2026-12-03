import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadJobLog } from "./action-calls.ts";

/** Das Log eines Jobs mit gestelltem fetch statt Forgejo: wann ein zweiter Abruf ohne Range erlaubt ist */

vi.mock("./auth/session.ts", () => ({ currentSession: async () => null }));

const PATH = { owner: "alice", repo: "hello" };

beforeEach(() => {
  vi.stubEnv("FORGEJO_URL", "https://forgejo.example");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const rangeOf = (init: RequestInit | undefined) => new Headers(init?.headers).get("range");

describe("loadJobLog", () => {
  it("holt ein leeres Log nach 416 ohne Range", async () => {
    const fetch = vi.fn(async (_url: string, init?: RequestInit) =>
      rangeOf(init) ? new Response("", { status: 416 }) : new Response("", { status: 200 }),
    );
    vi.stubGlobal("fetch", fetch);
    expect(await loadJobLog(PATH, 7)).toEqual({ ok: true, data: { state: "ok", lines: [], truncated: false } });
    expect(fetch.mock.calls.map(([, init]) => rangeOf(init))).toEqual(["bytes=-1048576", null]);
  });

  it("lädt bei einem Fehler von Forgejo (500) nicht das ganze Log ohne Range nach", async () => {
    const fetch = vi.fn(async () => new Response("boom", { status: 500 }));
    vi.stubGlobal("fetch", fetch);
    expect(await loadJobLog(PATH, 7)).toEqual({ ok: false, error: "unavailable" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("wartet nach einer Zeitüberschreitung nicht ein zweites Mal", async () => {
    const fetch = vi.fn(() => Promise.reject(new DOMException("The operation timed out.", "TimeoutError")));
    vi.stubGlobal("fetch", fetch);
    expect(await loadJobLog(PATH, 7)).toEqual({ ok: false, error: "unavailable" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
