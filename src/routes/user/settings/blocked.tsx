import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { BlockedUsers } from "~/components/settings/BlockedUsers.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { blockedQuery } from "~/queries/index.ts";

/** Blockierte Personen, wie /user/settings/blocked_users in Forgejo */
export const Route = createFileRoute("/user/settings/blocked")({
  loader: ({ context }) => context.queryClient.ensureQueryData(blockedQuery()),
  head: () => pageTitle(m.settings_blocked(), m.user_settings_title()),
  component: BlockedPage,
});

function BlockedPage() {
  const { data } = useSuspenseQuery(blockedQuery());
  return <BlockedUsers users={data} />;
}
