import { Link } from "@tanstack/react-router";
import type { Branch, Pull } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { interpolate } from "../interpolate.tsx";
import { RelativeTime } from "../RelativeTime.tsx";

/** Branch als Link in den Code; aus einem Fork mit Owner davor, wie in Forgejo */
function BranchLink({ branch, base }: { branch: Branch; base: Branch }) {
  const fromFork = branch.owner !== base.owner || branch.repo !== base.repo;
  const label = fromFork ? `${branch.owner}:${branch.ref}` : branch.ref;
  const className = "rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground";
  if (!branch.owner || !branch.repo) return <span className={className}>{label}</span>;
  return (
    <Link
      to="/$owner/$repo/tree/$"
      params={{ owner: branch.owner, repo: branch.repo, _splat: branch.ref }}
      className={`${className} hover:underline`}
    >
      {label}
    </Link>
  );
}

/** Zeile unter dem Titel: wer was wohin mergen möchte, oder wer es wann gemergt hat; die Branches als Links */
export function PullSummary({ pull }: { pull: Pull }) {
  const head = <BranchLink branch={pull.head} base={pull.base} />;
  const base = <BranchLink branch={pull.base} base={pull.base} />;
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
      {pull.merged ? (
        <>
          <span className="font-medium text-foreground">{pull.mergedBy?.login ?? pull.author.login}</span>
          {interpolate(m.pull_summary_merged, { head, base })}
          <RelativeTime iso={pull.mergedAt} />
        </>
      ) : (
        <>
          <span className="font-medium text-foreground">{pull.author.login}</span>
          {interpolate(m.pull_summary_wants, { head, base })}
        </>
      )}
    </span>
  );
}
