import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ArrowRightLeft } from "lucide-react";
import type { Repo } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { answerTransfer } from "~/server/fns/settings-actions.ts";
import { mutationErrorText } from "../mutation-error.ts";
import { Button } from "../ui/button.tsx";
import { SETTINGS_FAILURE_TEXT } from "./failure-text.ts";

/**
 * Hinweis auf eine ausstehende Übertragung im Repo-Kopf, wie im Forgejo-UI. Wer sie annehmen darf, sieht Annehmen und
 * Ablehnen; nach dem Annehmen liegt das Repo beim neuen Owner, und Verzweigt geht dorthin.
 */
export function TransferNotice({ repo }: { repo: Repo }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const transfer = repo.transfer;
  const answer = useMutation({
    mutationFn: (accept: boolean) => answerTransfer({ data: { owner: repo.owner, repo: repo.name, accept } }),
    onSuccess: async (result, accept) => {
      if (!result.ok) return;
      await client.invalidateQueries({ queryKey: ["repo", repo.owner, repo.name] });
      if (accept && transfer) {
        await navigate({ to: "/$owner/$repo", params: { owner: transfer.recipient, repo: repo.name } });
      }
    },
  });
  if (!transfer) return null;
  const error = answer.error
    ? mutationErrorText(answer.error)
    : answer.data && !answer.data.ok
      ? SETTINGS_FAILURE_TEXT[answer.data.reason]()
      : null;
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-3 rounded-md border border-warning-border bg-warning px-3 py-2 text-warning-foreground"
    >
      <ArrowRightLeft aria-hidden="true" className="size-4 shrink-0" />
      <p className="min-w-0 flex-1">
        {m.transfer_notice({ doer: transfer.doer, recipient: transfer.recipient })}
        {error ? <span className="block text-deleted-foreground">{error}</span> : null}
      </p>
      {transfer.canAnswer ? (
        <span className="flex gap-2">
          <Button size="sm" disabled={answer.isPending} onClick={() => answer.mutate(true)}>
            {m.transfer_accept()}
          </Button>
          <Button size="sm" variant="outline" disabled={answer.isPending} onClick={() => answer.mutate(false)}>
            {m.transfer_reject()}
          </Button>
        </span>
      ) : null}
    </div>
  );
}
