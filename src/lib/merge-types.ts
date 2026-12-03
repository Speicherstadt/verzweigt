import type { UpdateStyle } from "./settings-types.ts";
import type { MergeStyle, Person } from "./types.ts";

/** Wer den Auto-Merge geplant hat und wann; Forgejo merged, sobald die Pflicht-Prüfungen grün sind */
export type AutoMerge = { by: Person; at: string };

/** Was das Merge-Panel eines Pull Requests braucht: Merge, Auto-Merge und Branch aktualisieren */
export type MergeState = {
  /** Darf mergen: Schreibrecht, offen, nicht archiviert; Schutzregeln prüft Forgejo beim Merge */
  canMerge: boolean;
  mergeStyles: MergeStyle[];
  defaultMergeStyle: MergeStyle;
  /** Voreinstellung des Repos für „Branch nach dem Merge löschen“ */
  deleteBranchAfterMerge: boolean;
  /** Geplanter Auto-Merge nach der Timeline; die API hat dafür kein Feld */
  autoMerge: AutoMerge | null;
  /** Der Ziel-Branch hat Commits, die dem Branch fehlen */
  behind: boolean;
  /** Darf den Branch aktualisieren: angemeldet, offen, Schreibrecht oder Autorin; die Rechte prüft Forgejo */
  canUpdate: boolean;
  updateStyles: UpdateStyle[];
  defaultUpdateStyle: UpdateStyle;
};
