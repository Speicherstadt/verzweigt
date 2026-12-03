import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";
import { SettingsNav } from "~/components/settings/SettingsNav.tsx";
import { SETTINGS_SECTIONS } from "~/components/settings/sections.ts";
import { m } from "~/paraglide/messages.js";
import { repoQuery } from "~/queries/index.ts";
import { requireViewer } from "~/queries/require-viewer.ts";

/**
 * Rahmen der Einstellungen eines Repos: Navigation der Unterseiten, darunter die Seite. Wie in Forgejo nur angemeldet
 * und nur für Admins des Repos; alle anderen bekommen 404 (RequireRepoAdmin in services/context/permission.go).
 */
export const Route = createFileRoute("/$owner/$repo/settings")({
  beforeLoad: ({ context, location }) => requireViewer(context.queryClient, location.href),
  loader: async ({ context, params }) => {
    const repo = await context.queryClient.ensureQueryData(repoQuery(params));
    if (!repo.canAdmin) throw notFound();
  },
  component: SettingsLayout,
});

function SettingsLayout() {
  const { owner, repo } = Route.useParams();
  return (
    <div className="flex flex-col gap-6 px-6 pt-6 pb-12 md:flex-row md:px-9">
      <h2 className="sr-only">{m.settings_title()}</h2>
      <SettingsNav sections={SETTINGS_SECTIONS} params={{ owner, repo }} />
      <div className="flex min-w-0 max-w-4xl flex-1 flex-col gap-6">
        <Outlet />
      </div>
    </div>
  );
}
