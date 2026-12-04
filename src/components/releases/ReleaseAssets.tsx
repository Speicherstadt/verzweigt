import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Package, Paperclip } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { formatBytes } from "~/lib/format.ts";
import { type AssetResult, type ReleaseDetail, releaseUploadPath } from "~/lib/release-types.ts";
import type { ReleaseAsset } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { getLocale } from "~/paraglide/runtime.js";
import { deleteAsset, renameAsset } from "~/server/fns/releases.ts";
import { ConfirmButton } from "../settings/SettingsPanel.tsx";
import { Button } from "../ui/button.tsx";
import { TextField } from "../ui/field.tsx";
import { Input } from "../ui/input.tsx";
import { ASSET_FAILURE_TEXT, invalidateReleases, useReleaseAction } from "./use-release-action.ts";

type RepoKey = { owner: string; repo: string };

/**
 * Anhänge eines Releases: hochladen, umbenennen, löschen. Die Datei geht als Körper einer Anfrage an Verzweigt
 * (src/server/release-assets.ts), nie direkt an Forgejo; zu große Dateien hält schon der Browser zurück.
 */
export function ReleaseAssets({ repoKey, release }: { repoKey: RepoKey; release: ReleaseDetail }) {
  const remove = useReleaseAction(
    repoKey,
    (assetId: number) => deleteAsset({ data: { ...repoKey, id: release.id, assetId } }),
    ASSET_FAILURE_TEXT,
  );
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-surface" aria-labelledby="release-assets">
      <h3 id="release-assets" className="flex items-center gap-2 border-b border-border px-4 py-3 font-medium">
        <Paperclip aria-hidden="true" className="size-4 text-muted-foreground" />
        {m.release_assets()}
      </h3>
      {release.assets.length === 0 ? (
        <p className="border-b border-border px-4 py-3 text-muted-foreground">{m.release_assets_empty()}</p>
      ) : (
        <ul className="divide-y divide-border-subtle border-b border-border">
          {release.assets.map((asset) => (
            <AssetRow
              key={asset.id}
              repoKey={repoKey}
              releaseId={release.id}
              asset={asset}
              deleting={remove.mutation.isPending}
              onDelete={() => remove.mutation.mutate(asset.id)}
            />
          ))}
        </ul>
      )}
      {remove.error ? (
        <p role="alert" className="border-b border-border px-4 py-2.5 text-deleted-foreground">
          {remove.error}
        </p>
      ) : null}
      {release.uploads.enabled ? (
        <UploadForm repoKey={repoKey} releaseId={release.id} maxBytes={release.uploads.maxBytes} />
      ) : (
        <p className="px-4 py-3 text-muted-foreground">{m.asset_failed_disabled()}</p>
      )}
    </section>
  );
}

function AssetRow({
  repoKey,
  releaseId,
  asset,
  deleting,
  onDelete,
}: {
  repoKey: RepoKey;
  releaseId: number;
  asset: ReleaseAsset;
  deleting: boolean;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(asset.name);
  const rename = useReleaseAction(
    repoKey,
    (next: string) => renameAsset({ data: { ...repoKey, id: releaseId, assetId: asset.id, name: next } }),
    ASSET_FAILURE_TEXT,
  );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() === "") return;
    rename.mutation.mutate(name.trim(), { onSuccess: (result) => (result.ok ? setEditing(false) : undefined) });
  };
  return (
    <li className="flex flex-col gap-2 px-4 py-2.5">
      {editing ? (
        <form className="flex flex-wrap items-center gap-2" onSubmit={submit}>
          <Input
            aria-label={m.asset_name()}
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={255}
            className="min-w-48 flex-1"
          />
          <Button type="button" variant="outline" size="sm" onClick={() => setEditing(false)}>
            {m.settings_cancel()}
          </Button>
          <Button type="submit" size="sm" disabled={rename.mutation.isPending || name.trim() === ""}>
            {m.asset_rename_save()}
          </Button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          {asset.external ? (
            <ExternalLink aria-hidden="true" className="size-4 text-muted-foreground" />
          ) : (
            <Package aria-hidden="true" className="size-4 text-muted-foreground" />
          )}
          <a
            href={asset.url}
            className="min-w-0 flex-1 truncate font-medium hover:underline"
            {...(asset.external ? { rel: "noopener noreferrer" } : { download: asset.name })}
          >
            {asset.name}
          </a>
          {asset.external ? null : (
            <span className="text-[13px] text-muted-foreground">{formatBytes(asset.size, getLocale())}</span>
          )}
          <Button
            variant="outline"
            size="sm"
            aria-label={m.asset_rename_named({ name: asset.name })}
            onClick={() => {
              setName(asset.name);
              setEditing(true);
            }}
          >
            {m.asset_rename()}
          </Button>
          <ConfirmButton
            title={m.asset_delete_title({ name: asset.name })}
            text={m.asset_delete_text()}
            confirmLabel={m.release_delete()}
            aria-label={m.asset_delete_named({ name: asset.name })}
            disabled={deleting}
            onConfirm={onDelete}
          >
            {m.release_delete()}
          </ConfirmButton>
        </div>
      )}
      {rename.error ? (
        <p role="alert" className="text-deleted-foreground">
          {rename.error}
        </p>
      ) : null}
    </li>
  );
}

/** Lädt eine Datei hoch; die Antwort von Verzweigt ist ein AssetResult als JSON */
async function uploadFile(repoKey: RepoKey, releaseId: number, file: File): Promise<AssetResult> {
  const response = await fetch(releaseUploadPath(repoKey.owner, repoKey.repo, releaseId, file.name), {
    method: "POST",
    headers: { "content-type": "application/octet-stream" },
    body: file,
  });
  try {
    return (await response.json()) as AssetResult;
  } catch {
    return { ok: false, reason: "unknown" };
  }
}

function UploadForm({ repoKey, releaseId, maxBytes }: { repoKey: RepoKey; releaseId: number; maxBytes: number }) {
  const client = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const upload = useMutation({
    mutationFn: (chosen: File): Promise<AssetResult> =>
      chosen.size > maxBytes
        ? Promise.resolve({ ok: false, reason: "too_large" })
        : uploadFile(repoKey, releaseId, chosen),
    onSuccess: async (result) => {
      if (!result.ok) return;
      setFile(null);
      if (input.current) input.current.value = "";
      await invalidateReleases(client, repoKey);
    },
  });
  const error = upload.error
    ? ASSET_FAILURE_TEXT.unknown()
    : upload.data && !upload.data.ok
      ? ASSET_FAILURE_TEXT[upload.data.reason]()
      : null;
  return (
    <form
      aria-label={m.asset_upload()}
      className="flex flex-wrap items-end gap-3 px-4 py-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (file && !upload.isPending) upload.mutate(file);
      }}
    >
      <TextField
        ref={input}
        type="file"
        label={m.asset_file()}
        hint={m.asset_upload_hint({ size: formatBytes(maxBytes, getLocale()) })}
        onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        className="min-w-60 flex-1"
      />
      <Button type="submit" size="sm" disabled={!file || upload.isPending}>
        {upload.isPending ? m.asset_uploading() : m.asset_upload()}
      </Button>
      {error ? (
        <p role="alert" className="basis-full text-deleted-foreground">
          {error}
        </p>
      ) : upload.data?.ok && !upload.isPending ? (
        <p role="status" className="basis-full text-muted-foreground">
          {m.asset_uploaded()}
        </p>
      ) : null}
    </form>
  );
}
