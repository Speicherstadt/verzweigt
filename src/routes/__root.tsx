import { createRootRouteWithContext, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AppShell } from "~/components/AppShell.tsx";
import { getLocale } from "~/paraglide/runtime.js";
import { appInfoQuery, viewerQuery } from "~/queries/index.ts";
import type { RouterContext } from "~/router.tsx";
import { getMode } from "~/server/fns/app.ts";
import styles from "~/styles/app.css?url";

export const Route = createRootRouteWithContext<RouterContext>()({
  loader: async ({ context }) => {
    const [app, viewer, mode] = await Promise.all([
      context.queryClient.ensureQueryData(appInfoQuery()),
      context.queryClient.ensureQueryData(viewerQuery()),
      getMode(),
    ]);
    return { app, viewer, mode };
  },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "color-scheme", content: "light dark" },
      // i18n-ignore: Produktname
      { title: "Verzweigt" },
    ],
    links: [
      { rel: "stylesheet", href: styles },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
    ],
  }),
  shellComponent: Document,
  component: Root,
});

function Root() {
  const { app, viewer, mode } = Route.useLoaderData();
  return (
    <AppShell app={app} viewer={viewer} mode={mode}>
      <Outlet />
    </AppShell>
  );
}

function Document({ children }: { children: React.ReactNode }) {
  const data = Route.useLoaderData({ select: (d) => d, structuralSharing: false }) as
    | { app: { theme: string }; mode: string }
    | undefined;
  return (
    // data-mode setzt der Umschalter im Browser direkt (src/lib/preferences.ts); React soll es nicht zurücksetzen
    <html
      lang={getLocale()}
      data-theme={data?.app.theme ?? "neutral"}
      data-mode={data?.mode ?? "system"}
      suppressHydrationWarning
    >
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
