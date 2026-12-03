import { useMutation } from "@tanstack/react-query";
import { GitPullRequestArrow } from "lucide-react";
import { useId, useState } from "react";
import type { UpdateStyle } from "~/lib/settings-types.ts";
import type { PullPage } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { updateBranch } from "~/server/fns/pull-actions.ts";
import type { UpdateFailure } from "~/server/merge.ts";
import { mutationErrorText } from "../mutation-error.ts";
import { Button } from "../ui/button.tsx";
import { PanelRow } from "./PanelRow.tsx";
import { usePullRefresh } from "./use-pull-refresh.ts";

const STYLE_LABEL: Record<UpdateStyle, () => string> = {
  merge: m.merge_update_style_merge,
  rebase: m.merge_update_style_rebase,
};

const FAILURE_TEXT: Record<UpdateFailure, () => string> = {
  conflict: m.merge_update_failed_conflict,
  not_allowed: m.merge_update_failed_not_allowed,
  closed: m.merge_update_failed_closed,
  unknown: m.merge_update_failed_unknown,
};

/**
 * Der Branch liegt hinter dem Ziel: mit Recht dazu „Branch aktualisieren“ per Merge oder, wenn erlaubt, Rebase. Danach
 * steht der Hinweis noch, bis Forgejo neu geprüft hat (`isBehind` in src/server/merge.ts); bis dahin sagt die Zeile,
 * dass aktualisiert ist, solange sich der Ziel-Branch nicht wieder bewegt.
 */
export function UpdateBranchRow({ owner, repo, page }: { owner: string; repo: string; page: PullPage }) {
  const pull = page.issue;
  const styleId = useId();
  const [style, setStyle] = useState<UpdateStyle>(page.defaultUpdateStyle);
  const [updatedTo, setUpdatedTo] = useState("");
  const refresh = usePullRefresh(owner, repo, pull.number);
  const update = useMutation({
    mutationFn: (base: string) =>
      updateBranch({ data: { owner, repo, number: pull.number, style } }).then((result) => {
        if (result.ok) setUpdatedTo(base);
        return result;
      }),
    onSettled: refresh,
  });
  const failure = update.data?.ok === false ? FAILURE_TEXT[update.data.reason]() : null;
  const updated = updatedTo !== "" && updatedTo === pull.base.sha;
  if (updated)
    return (
      <PanelRow icon={<GitPullRequestArrow aria-hidden="true" />} className="text-muted-foreground">
        <p role="status">{m.merge_updated()}</p>
      </PanelRow>
    );
  return (
    <PanelRow icon={<GitPullRequestArrow aria-hidden="true" />} className="text-muted-foreground">
      <p className="font-medium">{m.merge_behind({ branch: pull.base.ref })}</p>
      <p className="text-muted-foreground">{m.merge_behind_text()}</p>
      {page.canUpdate ? (
        <div className="flex flex-wrap items-center gap-2">
          {page.updateStyles.length > 1 ? (
            <>
              <label htmlFor={styleId} className="sr-only">
                {m.merge_update_style()}
              </label>
              <select
                id={styleId}
                value={style}
                onChange={(event) => setStyle(event.target.value as UpdateStyle)}
                className="h-8 rounded-md border border-border bg-surface px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {page.updateStyles.map((option) => (
                  <option key={option} value={option}>
                    {STYLE_LABEL[option]()}
                  </option>
                ))}
              </select>
            </>
          ) : null}
          <Button variant="outline" size="sm" disabled={update.isPending} onClick={() => update.mutate(pull.base.sha)}>
            {m.merge_update_submit()}
          </Button>
        </div>
      ) : null}
      {failure || update.isError ? (
        <p role="alert" className="text-deleted-foreground">
          {failure ?? mutationErrorText(update.error)}
        </p>
      ) : null}
    </PanelRow>
  );
}
