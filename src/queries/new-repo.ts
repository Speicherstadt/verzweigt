import { queryOptions } from "@tanstack/react-query";
import { getNewRepoOptions } from "~/server/fns/new-repo.ts";

/** Besitzer und Vorlagen für ein neues Repo */
export const newRepoOptionsQuery = () =>
  queryOptions({ queryKey: ["new-repo"], queryFn: () => getNewRepoOptions(), staleTime: 60_000 });
