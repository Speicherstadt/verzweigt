import { useMutation, useQueryClient } from "@tanstack/react-query";

export type IssueKey = { owner: string; repo: string; number: number };

/**
 * Schreibvorgang an einem Issue; danach lädt die Seite das Issue, die Listen und den Repo-Kopf (Zahl offener Issues)
 * neu, statt den Stand im Browser nachzubauen.
 */
export function useIssueAction<T>({ owner, repo, number }: IssueKey, action: (variables: T) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ["issue", owner, repo, number] }),
        client.invalidateQueries({ queryKey: ["issues", owner, repo] }),
        client.invalidateQueries({ queryKey: ["repo", owner, repo] }),
      ]),
  });
}
