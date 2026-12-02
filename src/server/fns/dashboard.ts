import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Activity, Owner, Page, RepoSummary } from "../../lib/types.ts";
import { toActivity } from "../activity.ts";
import { currentSession } from "../auth/session.ts";
import { call, forgejo } from "../forgejo/client.ts";
import { toOwner, toRepoSummary } from "../forgejo/map.ts";
import { unwrap, unwrapPage } from "./shared.ts";

export type Dashboard = {
  feed: Page<Activity>;
  repos: RepoSummary[];
  orgs: Owner[];
};

const FEED_LIMIT = 20;

/**
 * Startseite nach der Anmeldung: Aktivität in den eigenen Repos und Organisationen (der Feed, den Forgejo auf seinem
 * Dashboard zeigt), dazu die zuletzt geänderten eigenen Repos und die Organisationen.
 */
export const getDashboard = createServerFn({ method: "GET" })
  .validator(z.object({ page: z.number().int().min(1).max(1000).default(1) }))
  .handler(async ({ data }): Promise<Dashboard> => {
    const session = await currentSession();
    if (!session) unwrap({ ok: false, error: "forbidden" });
    const login = session?.viewer.login ?? "";
    const [feed, repos, orgs] = await Promise.all([
      call(() =>
        forgejo().GET("/users/{username}/activities/feeds", {
          params: {
            path: { username: login },
            query: { "only-performed-by": false, page: data.page, limit: FEED_LIMIT },
          },
        }),
      ),
      call(() => forgejo().GET("/user/repos", { params: { query: { order_by: "recentupdate", limit: 8 } } })),
      call(() => forgejo().GET("/user/orgs", { params: { query: { limit: 50 } } })),
    ]);
    const { data: activities, total } = unwrapPage(feed);
    return {
      feed: { items: activities.map(toActivity), total, page: data.page, limit: FEED_LIMIT },
      repos: unwrap(repos).map(toRepoSummary),
      orgs: unwrap(orgs).map((org) => toOwner(org, true)),
    };
  });
