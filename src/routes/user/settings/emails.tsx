import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Emails } from "~/components/settings/Emails.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { emailsQuery } from "~/queries/index.ts";

/** E-Mail-Adressen der angemeldeten Person; in Forgejo unter /user/settings/account */
export const Route = createFileRoute("/user/settings/emails")({
  loader: ({ context }) => context.queryClient.ensureQueryData(emailsQuery()),
  head: () => pageTitle(m.settings_emails(), m.user_settings_title()),
  component: EmailsPage,
});

function EmailsPage() {
  const { data } = useSuspenseQuery(emailsQuery());
  return <Emails emails={data} />;
}
