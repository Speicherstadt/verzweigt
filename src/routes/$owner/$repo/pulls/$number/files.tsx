import { SplitSide } from "@git-diff-view/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, stripSearchParams } from "@tanstack/react-router";
import { Columns2, MessageSquare, Rows3, TriangleAlert } from "lucide-react";
import { z } from "zod";
import { type DiffAnnotations, DiffViewer } from "~/components/DiffViewer.tsx";
import { commentEditor, issuePermissions } from "~/components/issue/permissions.ts";
import { DraftForm, LineNotesView } from "~/components/pull/LineNotes.tsx";
import { ReviewDialog } from "~/components/pull/ReviewDialog.tsx";
import { useReviewDrafts } from "~/components/pull/use-review-drafts.ts";
import { Button, buttonVariants } from "~/components/ui/button.tsx";
import { cn } from "~/lib/cn.ts";
import { diffStats, lineInPatch } from "~/lib/diff.ts";
import { toIssueNumber } from "~/lib/issue-search.ts";
import { type LineNotes, notesForFile, placeDrafts, threadFits } from "~/lib/review-drafts.ts";
import type { DiffFile } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { pullFilesQuery, pullQuery, viewerQuery } from "~/queries/index.ts";

const searchSchema = z.object({
  view: z.enum(["split", "unified"]).default("unified").catch("unified"),
  /** Gesetzt vom Knopf „Zustimmen“, wenn Entwürfe vorliegen: öffnet den Review-Dialog mit vorgewählter Zustimmung */
  review: z.enum(["approve"]).optional().catch(undefined),
});

export const Route = createFileRoute("/$owner/$repo/pulls/$number/files")({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams({ view: "unified" as const })] },
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(pullFilesQuery({ ...params, number: toIssueNumber(params.number) ?? 0 })),
  component: PullFiles,
});

/**
 * Geänderte Dateien mit Fäden am aktuellen Kopf. Angemeldet lassen sich Zeilen kommentieren: Die Kommentare sammeln
 * sich als Entwurf im Browser und gehen mit „Review absenden“ zusammen an Forgejo.
 */
function PullFiles() {
  const params = Route.useParams();
  const { view, review } = Route.useSearch();
  const navigate = Route.useNavigate();
  const number = toIssueNumber(params.number) ?? 0;
  const { data: page } = useSuspenseQuery(pullQuery({ ...params, number }));
  const { data: diff } = useSuspenseQuery(pullFilesQuery({ ...params, number }));
  const { data: viewer } = useSuspenseQuery(viewerQuery());
  const drafts = useReviewDrafts(params.owner, params.repo, number);
  const { isAuthor } = issuePermissions(page, viewer);
  const mayEdit = commentEditor(page, viewer);
  // Reviews nimmt Forgejo von jeder angemeldeten Person mit Leserecht, nicht im archivierten Repo
  const canReview = viewer !== null && !page.archived && !page.issue.merged && page.issue.state === "open";
  // Die alte Seite einer umbenannten Datei hat in Forgejo den alten Pfad
  const pathsOf = (file: DiffFile) => ({ old: file.oldName || file.newName, new: file.newName || file.oldName });
  const patches = new Map(
    diff.files.flatMap((file) => {
      const paths = pathsOf(file);
      return [
        [`old\u0000${paths.old}`, file.patch],
        [`new\u0000${paths.new}`, file.patch],
      ] as const;
    }),
  );
  const elsewhere = page.threads.filter(
    (thread) => !threadFits(thread, patches.get(`${thread.side}\u0000${thread.path}`) ?? ""),
  ).length;
  const { placed, stray } = placeDrafts(
    diff.files.map((file) => ({ paths: pathsOf(file), patch: file.patch })),
    drafts.drafts,
  );
  const stats = diffStats(diff.files);
  const annotate = (file: DiffFile): DiffAnnotations<LineNotes> => {
    const paths = pathsOf(file);
    const draft = (side: SplitSide, line: number, body: string) => {
      const which = side === SplitSide.old ? "old" : "new";
      drafts.add({ path: paths[which], side: which, line, text: lineInPatch(file.patch, which, line) ?? "", body });
    };
    return {
      extendData: notesForFile(paths, file.patch, page.threads, placed),
      diffViewAddWidget: canReview,
      renderWidgetLine: ({ side, lineNumber, onClose }) => (
        <div className="border-y border-border bg-background font-sans whitespace-normal">
          <DraftForm
            owner={params.owner}
            repo={params.repo}
            onSave={(body) => {
              draft(side, lineNumber, body);
              onClose();
            }}
            onCancel={onClose}
          />
        </div>
      ),
      renderExtendLine: ({ data, side, lineNumber }) => (
        <LineNotesView
          owner={params.owner}
          repo={params.repo}
          number={number}
          notes={data}
          canReview={canReview}
          mayEdit={mayEdit}
          onAdd={(body) => draft(side, lineNumber, body)}
          onEdit={drafts.edit}
          onRemove={drafts.remove}
        />
      ),
    };
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-muted-foreground">
          {m.diff_summary({ files: stats.files })}{" "}
          <span className="font-mono text-added-foreground">+{stats.additions}</span>{" "}
          <span className="font-mono text-deleted-foreground">−{stats.deletions}</span>
        </p>
        <ViewSwitch view={view} />
        {canReview ? (
          <ReviewDialog
            owner={params.owner}
            repo={params.repo}
            number={number}
            headSha={diff.headSha}
            isAuthor={isAuthor}
            drafts={placed}
            onSubmitted={() => drafts.removeAll(placed.map((draft) => draft.id))}
            requested={review === "approve" ? "APPROVED" : null}
            onRequestSeen={() =>
              void navigate({ search: (previous) => ({ ...previous, review: undefined }), replace: true })
            }
          />
        ) : null}
      </div>
      {canReview ? <p className="text-xs text-muted-foreground">{m.review_hint()}</p> : null}
      {stray.length > 0 ? (
        <StrayDrafts count={stray.length} onDiscard={() => drafts.removeAll(stray.map((draft) => draft.id))} />
      ) : null}
      {elsewhere > 0 ? (
        <p className="flex items-center gap-2 text-muted-foreground">
          <MessageSquare aria-hidden="true" className="size-4" />
          <Link to="/$owner/$repo/pulls/$number" params={params} className="hover:underline">
            {m.review_earlier_threads({ count: elsewhere })}
          </Link>
        </p>
      ) : null}
      {diff.truncated ? (
        <p className="flex items-center gap-2 rounded-lg bg-warning px-4 py-3 text-warning-foreground">
          <TriangleAlert aria-hidden="true" className="size-4" />
          {m.diff_truncated()}
        </p>
      ) : null}
      <DiffViewer
        owner={params.owner}
        repo={params.repo}
        sha={diff.headSha}
        files={diff.files}
        mode={view}
        annotate={annotate}
      />
    </div>
  );
}

/** Diff einspaltig oder nebeneinander; die Wahl steht in der Adresse */
function ViewSwitch({ view }: { view: "split" | "unified" }) {
  return (
    <fieldset className="ml-auto flex rounded-md border border-border p-0.5">
      <legend className="sr-only">{m.diff_view()}</legend>
      {(["unified", "split"] as const).map((mode) => (
        <Link
          key={mode}
          to="."
          search={{ view: mode }}
          replace
          aria-current={view === mode ? "true" : undefined}
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "h-7",
            view === mode ? "bg-muted text-foreground" : "text-muted-foreground",
          )}
        >
          {mode === "split" ? <Columns2 aria-hidden="true" /> : <Rows3 aria-hidden="true" />}
          {mode === "split" ? m.diff_split() : m.diff_unified()}
        </Link>
      ))}
    </fieldset>
  );
}

/** Entwürfe, deren Zeile es nach einem Push nicht mehr gibt; sie gehen nicht mit dem Review hinaus */
function StrayDrafts({ count, onDiscard }: { count: number; onDiscard: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg bg-warning px-4 py-3 text-warning-foreground">
      <TriangleAlert aria-hidden="true" className="size-4" />
      <p className="min-w-0 flex-1">{m.review_stray_drafts({ count })}</p>
      <Button variant="outline" size="sm" onClick={onDiscard}>
        {m.review_discard_stray()}
      </Button>
    </div>
  );
}
