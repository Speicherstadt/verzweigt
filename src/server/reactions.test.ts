import { describe, expect, it } from "vitest";
import { mapLimit, toReaction } from "./reactions.ts";

describe("mapLimit", () => {
  it("liefert die Ergebnisse in der Reihenfolge der Eingabe und läuft höchstens limit gleichzeitig", async () => {
    let running = 0;
    let peak = 0;
    const results = await mapLimit([30, 10, 20, 5, 15], 2, async (delay) => {
      running += 1;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setTimeout(resolve, delay));
      running -= 1;
      return delay * 2;
    });
    expect(results).toEqual([60, 20, 40, 10, 30]);
    expect(peak).toBe(2);
  });

  it("ohne Einträge eine leere Liste", async () => {
    expect(await mapLimit([], 8, async () => 1)).toEqual([]);
  });
});

describe("toReaction", () => {
  it("nimmt Art und Login, fehlende Felder leer", () => {
    expect(toReaction({ content: "+1", user: { login: "alice", login_name: "" } })).toEqual({
      content: "+1",
      login: "alice",
    });
    expect(toReaction({})).toEqual({ content: "", login: "" });
  });
});
