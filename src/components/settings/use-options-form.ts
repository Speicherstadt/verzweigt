import { useState } from "react";
import { changedOptions } from "~/lib/repo-settings.ts";
import type { RepoOptions } from "~/lib/settings-types.ts";
import { editRepo } from "~/server/fns/settings-actions.ts";
import { useDraftGuard } from "../issue/use-draft-guard.ts";
import { useSettingsAction } from "./use-settings-action.ts";

const pick = <K extends keyof RepoOptions>(options: RepoOptions, keys: readonly K[]) =>
  Object.fromEntries(keys.map((key) => [key, options[key]])) as Pick<RepoOptions, K>;

/**
 * Ein Formular über einige Felder von RepoOptions: Entwurf, Änderungen gegenüber dem gespeicherten Stand und Speichern
 * über PATCH /repos/{owner}/{repo}. Kommt nach dem Speichern ein neuer Stand, übernimmt der Entwurf ihn.
 */
export function useOptionsForm<K extends keyof RepoOptions>(
  repo: { owner: string; repo: string },
  saved: RepoOptions,
  keys: readonly K[],
) {
  const savedPart = pick(saved, keys);
  const savedKey = JSON.stringify(savedPart);
  const [base, setBase] = useState(savedKey);
  const [draft, setDraft] = useState(savedPart);
  if (base !== savedKey) {
    setBase(savedKey);
    setDraft(savedPart);
  }
  const changed = changedOptions(saved, draft);
  const dirty = Object.keys(changed).length > 0;
  useDraftGuard(dirty);
  const action = useSettingsAction(repo, (options: Partial<RepoOptions>) => editRepo({ data: { ...repo, options } }));
  const set = <F extends K>(field: F, value: RepoOptions[F]) => setDraft((current) => ({ ...current, [field]: value }));
  return { draft, set, changed, dirty, ...action };
}
