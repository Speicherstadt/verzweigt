import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AssetFailure, ReleaseFailure } from "~/lib/release-types.ts";
import { m } from "~/paraglide/messages.js";
import { mutationErrorText } from "../mutation-error.ts";

type RepoKey = { owner: string; repo: string };

/** Eigene Texte zu den Gründen, aus denen Forgejo eine Änderung an einem Release ablehnt (releaseFailure) */
export const RELEASE_FAILURE_TEXT: Record<ReleaseFailure, () => string> = {
  exists: m.release_failed_exists,
  protected: m.release_failed_protected,
  empty: m.release_failed_empty,
  target_not_found: m.release_failed_target,
  tag_invalid: m.release_failed_tag_invalid,
  archived: m.release_failed_archived,
  forbidden: m.release_failed_forbidden,
  not_found: m.release_failed_not_found,
  unknown: m.release_failed_unknown,
};

/** Texte zu abgelehnten Uploads und Änderungen an Anhängen (assetFailure, uploadReleaseAsset) */
export const ASSET_FAILURE_TEXT: Record<AssetFailure, () => string> = {
  too_large: m.asset_failed_too_large,
  length_required: m.asset_failed_unknown,
  name_invalid: m.asset_failed_name,
  type_forbidden: m.asset_failed_type,
  quota: m.asset_failed_quota,
  disabled: m.asset_failed_disabled,
  forbidden: m.release_failed_forbidden,
  not_found: m.release_failed_not_found,
  unknown: m.asset_failed_unknown,
};

/** Nach einer Änderung: Liste, Release, Zahl im Tab und die Auswahl der Refs (ein neuer Tag) neu laden */
export function invalidateReleases(client: ReturnType<typeof useQueryClient>, { owner, repo }: RepoKey) {
  return Promise.all([
    client.invalidateQueries({ queryKey: ["releases", owner, repo] }),
    client.invalidateQueries({ queryKey: ["release", owner, repo] }),
    client.invalidateQueries({ queryKey: ["repo", owner, repo] }),
    client.invalidateQueries({ queryKey: ["refs", owner, repo] }),
  ]);
}

/**
 * Eine Änderung an einem Release oder Anhang; danach lädt die Seite neu. `error` ist der Text zu einer Ablehnung oder
 * einem Fehler, `texts` ordnet die Gründe zu.
 */
export function useReleaseAction<V, R extends string>(
  repoKey: RepoKey,
  action: (variables: V) => Promise<{ ok: true } | { ok: false; reason: R }>,
  texts: Record<R, () => string>,
) {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: action,
    onSuccess: (result) => (result.ok ? invalidateReleases(client, repoKey) : undefined),
  });
  const error = mutation.error
    ? mutationErrorText(mutation.error)
    : mutation.data && !mutation.data.ok
      ? texts[mutation.data.reason]()
      : null;
  return { mutation, error };
}
