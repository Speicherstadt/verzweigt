import { QueryClient } from "@tanstack/react-query";

/** Daten aus Forgejo gelten eine Minute als frisch; ein Fehler wird nicht wiederholt (die Seite zeigt ihn) */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { staleTime: 60_000, gcTime: 5 * 60_000, retry: false, refetchOnWindowFocus: false } },
  });
}
