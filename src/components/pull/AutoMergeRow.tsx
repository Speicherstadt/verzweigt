import { useMutation } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import type { AutoMerge } from "~/lib/merge-types.ts";
import { m } from "~/paraglide/messages.js";
import { cancelAutoMerge } from "~/server/fns/pull-actions.ts";
import type { CancelAutoMergeFailure } from "~/server/merge.ts";
import { mutationErrorText } from "../mutation-error.ts";
import { Button } from "../ui/button.tsx";
import { PanelRow } from "./PanelRow.tsx";
import { usePullRefresh } from "./use-pull-refresh.ts";

const FAILURE_TEXT: Record<CancelAutoMergeFailure, () => string> = {
  not_scheduled: m.merge_auto_cancel_failed_not_scheduled,
  not_allowed: m.merge_auto_cancel_failed_not_allowed,
  unknown: m.merge_auto_cancel_failed_unknown,
};

/**
 * Ein geplanter Auto-Merge: wer ihn geplant hat und, mit Recht zum Mergen, Abbrechen. Forgejo merged von sich aus;
 * die Seite lädt solange nach (pullQuery).
 */
export function AutoMergeRow({
  owner,
  repo,
  number,
  autoMerge,
  canCancel,
}: {
  owner: string;
  repo: string;
  number: number;
  autoMerge: AutoMerge;
  canCancel: boolean;
}) {
  const refresh = usePullRefresh(owner, repo, number);
  const cancel = useMutation({
    mutationFn: () => cancelAutoMerge({ data: { owner, repo, number } }),
    onSettled: refresh,
  });
  const failure = cancel.data?.ok === false ? FAILURE_TEXT[cancel.data.reason]() : null;
  return (
    <PanelRow icon={<Clock aria-hidden="true" />} className="text-accent">
      <p className="font-medium">{m.merge_auto_scheduled({ login: autoMerge.by.login })}</p>
      <p className="text-muted-foreground">{m.merge_auto_scheduled_text()}</p>
      {canCancel ? (
        <div>
          <Button variant="outline" size="sm" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
            {m.merge_auto_cancel()}
          </Button>
        </div>
      ) : null}
      {failure || cancel.isError ? (
        <p role="alert" className="text-deleted-foreground">
          {failure ?? mutationErrorText(cancel.error)}
        </p>
      ) : null}
    </PanelRow>
  );
}
