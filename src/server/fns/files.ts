import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { encodePath } from "../../lib/paths.ts";
import type { Blob, Entry, Tree } from "../../lib/types.ts";
import { call, fetchRaw, forgejo } from "../forgejo/client.ts";
import type { Result } from "../forgejo/errors.ts";
import { sortEntries, toEntry } from "../forgejo/map.ts";
import {
  HIGHLIGHT_MAX_BYTES,
  HIGHLIGHT_MAX_LINES,
  highlightLines,
  isBinary,
  languageFor,
  plainLines,
  splitLines,
} from "../highlight.ts";
import { renderMarkdown } from "../markdown.ts";
import { resolveSplat, splatSchema } from "./refs.ts";
import { unwrap } from "./shared.ts";

/** Ordner und Dateien eines Refs (Datei-Browser, Repo-Übersicht) */

async function listFolder(owner: string, repo: string, ref: string, path: string): Promise<Result<Entry[]>> {
  const result = path
    ? await call(() =>
        forgejo().GET("/repos/{owner}/{repo}/contents/{filepath}", {
          params: { path: { owner, repo, filepath: path }, query: { ref } },
        }),
      )
    : await call(() =>
        forgejo().GET("/repos/{owner}/{repo}/contents", { params: { path: { owner, repo }, query: { ref } } }),
      );
  if (!result.ok) return result;
  // Bei einer Datei liefert Forgejo ein Objekt statt einer Liste
  if (!Array.isArray(result.data)) return { ok: false, error: "not_found" };
  return { ok: true, data: sortEntries(result.data.map(toEntry)) };
}

export const getTree = createServerFn({ method: "GET" })
  .validator(splatSchema)
  .handler(async ({ data }): Promise<Tree> => {
    const resolved = unwrap(await resolveSplat(data.owner, data.repo, data.splat));
    const entries = unwrap(await listFolder(data.owner, data.repo, resolved.ref, resolved.path));
    const { path, ...ref } = resolved;
    return { ref, path, entries };
  });

/** Wurzel des Standard-Branches für die Repo-Übersicht */
export const getRootEntries = createServerFn({ method: "GET" })
  .validator(z.object({ owner: z.string().min(1), repo: z.string().min(1), ref: z.string().min(1) }))
  .handler(async ({ data }) => unwrap(await listFolder(data.owner, data.repo, data.ref, "")));

const IMAGE = /\.(png|jpe?g|gif|webp|avif|bmp|ico|svg)$/i;
const MARKDOWN = /\.(md|markdown|mdown|mkd)$/i;

async function readRaw(owner: string, repo: string, ref: string, path: string): Promise<Result<Uint8Array>> {
  const result = await fetchRaw(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/raw/${encodePath(path)}?ref=${encodeURIComponent(ref)}`,
  );
  if (!result.ok) return result;
  return { ok: true, data: new Uint8Array(await result.data.arrayBuffer()) };
}

/** Was die Dateiansicht zeigt: Code, gerendertes Markdown, Bild, oder bei Binär und zu groß nur den Download */
export async function describeBlob(file: {
  owner: string;
  repo: string;
  ref: string;
  path: string;
  size: number;
}): Promise<Result<Blob>> {
  if (IMAGE.test(file.path)) return { ok: true, data: { kind: "image", size: file.size } };
  if (file.size > HIGHLIGHT_MAX_BYTES) return { ok: true, data: { kind: "large", size: file.size } };
  const raw = await readRaw(file.owner, file.repo, file.ref, file.path);
  if (!raw.ok) return raw;
  if (isBinary(raw.data)) return { ok: true, data: { kind: "binary", size: file.size } };
  const text = new TextDecoder().decode(raw.data);
  const lineCount = splitLines(text).length;
  if (lineCount > HIGHLIGHT_MAX_LINES) return { ok: true, data: { kind: "large", size: file.size } };
  const language = languageFor(file.path);
  const lines = await highlightLines(text, language);
  if (MARKDOWN.test(file.path)) {
    const html = await renderMarkdown(text, file);
    if (html.ok) return { ok: true, data: { kind: "markdown", html: html.data, lines, size: file.size, lineCount } };
  }
  return { ok: true, data: { kind: "code", lines, size: file.size, language, lineCount } };
}

export const getBlob = createServerFn({ method: "GET" })
  .validator(splatSchema)
  .handler(async ({ data }) => {
    const resolved = unwrap(await resolveSplat(data.owner, data.repo, data.splat));
    const { path, ...ref } = resolved;
    const meta = unwrap(
      await call(() =>
        forgejo().GET("/repos/{owner}/{repo}/contents/{filepath}", {
          params: { path: { owner: data.owner, repo: data.repo, filepath: path }, query: { ref: ref.ref } },
        }),
      ),
    );
    if (Array.isArray(meta) || !path) return { ref, path, isDir: true as const };
    const entry = toEntry(meta);
    const blob = unwrap(
      await describeBlob({ owner: data.owner, repo: data.repo, ref: ref.ref, path, size: entry.size }),
    );
    return { ref, path, isDir: false as const, entry, blob };
  });

/** README der Wurzel (Name aus pickReadme), gerendert; null, wenn es fehlt oder zu groß ist */
export const getReadme = createServerFn({ method: "GET" })
  .validator(
    z.object({ owner: z.string().min(1), repo: z.string().min(1), ref: z.string().min(1), name: z.string().min(1) }),
  )
  .handler(async ({ data }): Promise<{ name: string; html: string } | null> => {
    const raw = await readRaw(data.owner, data.repo, data.ref, data.name);
    if (!raw.ok || raw.data.length > HIGHLIGHT_MAX_BYTES) return null;
    const text = new TextDecoder().decode(raw.data);
    if (!MARKDOWN.test(data.name)) return { name: data.name, html: `<pre>${plainLines(text).join("\n")}</pre>` };
    const html = await renderMarkdown(text, { owner: data.owner, repo: data.repo, ref: data.ref, path: data.name });
    return html.ok ? { name: data.name, html: html.data } : null;
  });
