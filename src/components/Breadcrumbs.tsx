import { Link } from "@tanstack/react-router";
import { Fragment } from "react";
import { breadcrumbs, joinSplat } from "~/lib/paths.ts";
import { m } from "~/paraglide/messages.js";

/** Repo / Ordner / Datei; jeder Ordner verlinkt auf /tree */
export function Breadcrumbs({
  owner,
  repo,
  gitRef,
  path,
}: {
  owner: string;
  repo: string;
  gitRef: string;
  path: string;
}) {
  const crumbs = breadcrumbs(path);
  return (
    <nav aria-label={m.breadcrumbs_label()} className="min-w-0">
      <ol className="flex flex-wrap items-center gap-1 font-mono text-[13px]">
        <li>
          <Link
            to="/$owner/$repo/tree/$"
            params={{ owner, repo, _splat: gitRef }}
            className="font-semibold text-foreground hover:underline"
          >
            {repo}
          </Link>
        </li>
        {crumbs.map((crumb, index) => (
          <Fragment key={crumb.path}>
            <li aria-hidden="true" className="text-muted-foreground">
              /
            </li>
            <li>
              {index === crumbs.length - 1 ? (
                <span aria-current="page" className="font-semibold">
                  {crumb.name}
                </span>
              ) : (
                <Link
                  to="/$owner/$repo/tree/$"
                  params={{ owner, repo, _splat: joinSplat(gitRef, crumb.path) }}
                  className="text-foreground hover:underline"
                >
                  {crumb.name}
                </Link>
              )}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}
