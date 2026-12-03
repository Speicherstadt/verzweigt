import { z } from "zod";

/** Suchparameter der Listen von Issues und Pull Requests eines Repos, in der URL */
export const issueSearchSchema = z.object({
  state: z.enum(["open", "closed"]).default("open").catch("open"),
  q: z.string().default("").catch(""),
  // Ein Label mit Komma lässt sich bei Forgejo nicht filtern (labels wird an Kommas getrennt)
  label: z
    .string()
    .refine((label) => !label.includes(","))
    .default("")
    .catch(""),
  milestone: z.string().default("").catch(""),
  page: z.number().int().min(1).default(1).catch(1),
});

export type IssueSearch = z.infer<typeof issueSearchSchema>;

export const ISSUE_SEARCH_DEFAULTS = { state: "open" as const, q: "", label: "", milestone: "", page: 1 };

/** Die Suchparameter als Filter für listIssues */
export const toIssueFilters = (search: IssueSearch, type: "issues" | "pulls") => ({
  type,
  state: search.state,
  q: search.q,
  labels: search.label ? [search.label] : [],
  milestone: search.milestone,
  page: search.page,
});

/** Nummer eines Issues oder Pull Requests aus der URL; sonst null (404) */
export const toIssueNumber = (value: string) => (/^[1-9]\d{0,9}$/.test(value) ? Number(value) : null);
