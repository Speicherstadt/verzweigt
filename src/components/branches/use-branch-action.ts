import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { BranchFailure, BranchResult } from "~/lib/branch-types.ts";
import { m } from "~/paraglide/messages.js";
import { mutationErrorText } from "../mutation-error.ts";

type RepoKey = { owner: string; repo: string };

/** Eigene Texte zu den Gründen, aus denen Forgejo eine Änderung an einem Branch ablehnt (branchFailure) */
const FAILURE_TEXT: Record<BranchFailure, () => string> = {
  exists: m.branch_failed_exists,
  ref_not_found: m.branch_failed_ref_not_found,
  name_invalid: m.branch_failed_name_invalid,
  default: m.branch_failed_default,
  protected: m.branch_failed_protected,
  mirror: m.branch_failed_mirror,
  archived: m.branch_failed_archived,
  forbidden: m.branch_failed_forbidden,
  not_found: m.branch_failed_not_found,
  unknown: m.branch_failed_unknown,
};

/**
 * Anlegen oder Löschen eines Branches; danach lädt die Seite die Liste und die Auswahl von Branch und Tag neu. `error`
 * ist der Text zu einer Ablehnung oder einem Fehler.
 */
export function useBranchAction<V>({ owner, repo }: RepoKey, action: (variables: V) => Promise<BranchResult>) {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: action,
    onSuccess: (result) =>
      result.ok
        ? Promise.all([
            client.invalidateQueries({ queryKey: ["branches", owner, repo] }),
            client.invalidateQueries({ queryKey: ["refs", owner, repo] }),
          ])
        : undefined,
  });
  const error = mutation.error
    ? mutationErrorText(mutation.error)
    : mutation.data && !mutation.data.ok
      ? FAILURE_TEXT[mutation.data.reason]()
      : null;
  return { mutation, error };
}
