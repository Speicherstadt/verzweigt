import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { loadFilePatch } from "../diff.ts";

/** Patch einer Datei, den der Browser beim Aufklappen nachlädt (schwere Dateien, Diffs über 8 MB) */

const name = z.string().min(1).max(100);
const base = { owner: name, repo: name, path: z.string().min(1).max(4096) };

export const filePatchSchema = z.union([
  z.object({ ...base, pull: z.number().int().min(1) }),
  z.object({ ...base, sha: z.string().regex(/^[0-9a-f]{4,64}$/i) }),
]);

export const getFilePatch = createServerFn({ method: "GET" })
  .validator(filePatchSchema)
  .handler(async ({ data }) => {
    const { path, ...source } = data;
    return { file: await loadFilePatch(source, path) };
  });
