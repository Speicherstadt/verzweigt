import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { GpgKeys } from "~/components/settings/GpgKeys.tsx";
import { SshKeys } from "~/components/settings/SshKeys.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { keysQuery } from "~/queries/index.ts";

/** SSH- und GPG-Schlüssel der angemeldeten Person, wie /user/settings/keys in Forgejo */
export const Route = createFileRoute("/user/settings/keys")({
  loader: ({ context }) => context.queryClient.ensureQueryData(keysQuery()),
  head: () => pageTitle(m.settings_user_keys(), m.user_settings_title()),
  component: KeysPage,
});

function KeysPage() {
  const { data } = useSuspenseQuery(keysQuery());
  return (
    <>
      <SshKeys keys={data.ssh} />
      <GpgKeys keys={data.gpg} token={data.gpgToken} />
    </>
  );
}
