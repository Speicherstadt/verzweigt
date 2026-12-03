import type { DiffFile } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";

/** Farbe und Name des Zustands einer Datei im Diff und im Vergleich zweier Branches */

export const STATUS_STYLE: Record<DiffFile["status"], string> = {
  added: "bg-added text-added-foreground",
  deleted: "bg-deleted text-deleted-foreground",
  modified: "bg-muted text-muted-foreground",
  renamed: "bg-warning text-warning-foreground",
};

export const STATUS_LABEL: Record<DiffFile["status"], () => string> = {
  added: m.diff_added,
  deleted: m.diff_deleted,
  modified: m.diff_modified,
  renamed: m.diff_renamed,
};
