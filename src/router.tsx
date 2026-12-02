import type { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { createIsomorphicFn, getGlobalStartContext } from "@tanstack/react-start";
import { ErrorState, NotFound } from "./components/ErrorState.tsx";
import { PageSkeleton } from "./components/PageSkeleton.tsx";
import { createQueryClient } from "./queries/client.ts";
import { routeTree } from "./routeTree.gen.ts";

export type RouterContext = { queryClient: QueryClient };

/** Nonce der Anfrage für die Skripte von SSR und Hydration (src/server.ts setzt sie, die CSP verlangt sie) */
const requestNonce = createIsomorphicFn()
  .server(() => (getGlobalStartContext() as { nonce?: string } | undefined)?.nonce)
  .client(() => undefined);

export function getRouter() {
  const queryClient = createQueryClient();
  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Beim Hover oder Fokus auf einen Link lädt der Router die Daten der Zielseite vor
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
    defaultPendingMs: 150,
    defaultPendingComponent: PageSkeleton,
    defaultErrorComponent: ErrorState,
    defaultNotFoundComponent: NotFound,
    ssr: { nonce: requestNonce() },
  });
  setupRouterSsrQueryIntegration({ router, queryClient });
  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
