import { useQueryClient } from "@tanstack/react-query";
import { invalidateIssueLists } from "../issue/use-issue-action.ts";

/** Lädt nach einem Merge, Auto-Merge oder Aktualisieren die Seite, ihre Dateien und die Listen neu */
export function usePullRefresh(owner: string, repo: string, number: number) {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ["pull", owner, repo, number] }),
      client.invalidateQueries({ queryKey: ["pull-files", owner, repo, number] }),
      invalidateIssueLists(client, owner, repo),
    ]);
}
