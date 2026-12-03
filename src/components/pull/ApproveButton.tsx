import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Check, CircleCheck } from "lucide-react";
import type { QuickApproval } from "~/lib/reviews.ts";
import { m } from "~/paraglide/messages.js";
import { submitReview } from "~/server/fns/pull-actions.ts";
import { invalidateIssueLists } from "../issue/use-issue-action.ts";
import { mutationErrorText } from "../mutation-error.ts";
import { Button } from "../ui/button.tsx";
import { hasStoredDrafts } from "./use-review-drafts.ts";

/**
 * Zustimmen mit einem Klick: ein Review `APPROVED` ohne Text am Kopf, den die Seite zeigt. Liegen Entwürfe von
 * Zeilenkommentaren im Browser, öffnet der Klick stattdessen den Review-Dialog der Dateien mit vorgewählter
 * Zustimmung, damit sie mitgehen. Wann der Knopf erscheint, entscheidet `quickApproval`.
 */
export function ApproveButton({
  owner,
  repo,
  number,
  headSha,
  state,
}: {
  owner: string;
  repo: string;
  number: number;
  headSha: string;
  state: QuickApproval;
}) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const approve = useMutation({
    mutationFn: () =>
      submitReview({ data: { owner, repo, number, event: "APPROVED", body: "", commitId: headSha, comments: [] } }),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ["pull", owner, repo, number] }),
        invalidateIssueLists(client, owner, repo),
      ]),
  });
  if (state === "hidden") return null;
  if (state === "approved")
    return (
      <span className="flex h-8 items-center gap-1.5 text-added-foreground">
        <CircleCheck aria-hidden="true" className="size-4" />
        {m.pull_approved_by_you()}
      </span>
    );
  const click = () => {
    if (hasStoredDrafts(owner, repo, number))
      void navigate({
        to: "/$owner/$repo/pulls/$number/files",
        params: { owner, repo, number: String(number) },
        // Steht der Klick schon auf den Dateien, bleibt die gewählte Ansicht (einspaltig oder nebeneinander)
        search: (previous) => ({ ...previous, review: "approve" as const }),
      });
    else approve.mutate();
  };
  return (
    <>
      <Button variant="outline" size="sm" onClick={click} disabled={approve.isPending}>
        <Check aria-hidden="true" />
        {m.pull_approve()}
      </Button>
      {approve.isError ? (
        <p role="alert" className="order-last w-full text-deleted-foreground">
          {m.pull_approve_failed({ reason: mutationErrorText(approve.error) })}
        </p>
      ) : null}
    </>
  );
}
