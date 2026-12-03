import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Avatar } from "~/components/Avatar.tsx";
import { SettingsFrame } from "~/components/settings/SettingsFrame.tsx";
import { USER_SETTINGS_SECTIONS } from "~/components/settings/sections.ts";
import { m } from "~/paraglide/messages.js";
import { viewerQuery } from "~/queries/index.ts";
import { requireViewer } from "~/queries/require-viewer.ts";

/** Einstellungen der angemeldeten Person, wie /user/settings in Forgejo; jede sieht nur ihre eigenen */
export const Route = createFileRoute("/user/settings")({
  beforeLoad: ({ context, location }) => requireViewer(context.queryClient, location.href),
  component: UserSettingsLayout,
});

function UserSettingsLayout() {
  const { data: viewer } = useSuspenseQuery(viewerQuery());
  if (!viewer) return null;
  return (
    <SettingsFrame
      heading={
        <>
          <Avatar src={viewer.avatar} name={viewer.login} size={40} />
          <div className="flex min-w-0 flex-col">
            <h1 className="truncate text-xl font-semibold tracking-tight">{m.user_settings_title()}</h1>
            <span className="truncate text-muted-foreground">{viewer.fullName || viewer.login}</span>
          </div>
        </>
      }
      sections={USER_SETTINGS_SECTIONS}
      params={{}}
      forgejoPage={(section) => ({ kind: "user-settings", section })}
    >
      <Outlet />
    </SettingsFrame>
  );
}
