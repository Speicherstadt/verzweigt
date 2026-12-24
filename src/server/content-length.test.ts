import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";
import { expect, it } from "vitest";
import { copyLength } from "./content-length.ts";

it("nimmt die Länge nur von ungepackten Antworten", async () => {
  const text = "x".repeat(5000);
  const server = createServer((request, response) => {
    if (request.url !== "/gzip") return response.end(text);
    const body = gzipSync(text);
    return response.writeHead(200, { "content-encoding": "gzip", "content-length": body.length }).end(body);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    for (const [path, length] of [
      ["/gzip", null],
      ["/", "5000"],
    ] as const) {
      const upstream = await fetch(base + path);
      const headers = new Headers();
      copyLength(upstream.headers, headers);
      expect(await upstream.text()).toBe(text);
      expect(headers.get("content-length"), path).toBe(length);
    }
  } finally {
    server.close();
  }
});
