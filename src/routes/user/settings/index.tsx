import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ProfileAvatar, ProfileForm } from "~/components/settings/ProfileForm.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { profileQuery } from "~/queries/index.ts";

/** Profil, Privatsphäre und Avatar der angemeldeten Person, wie /user/settings in Forgejo */
export const Route = createFileRoute("/user/settings/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQuery()),
  head: () => pageTitle(m.settings_profile(), m.user_settings_title()),
  component: ProfilePage,
});

function ProfilePage() {
  const { data } = useSuspenseQuery(profileQuery());
  return (
    <>
      <ProfileForm profile={data} />
      <ProfileAvatar profile={data} />
    </>
  );
}
