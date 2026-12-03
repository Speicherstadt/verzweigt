import { CircleAlert, CircleCheck, CircleDot, CircleX } from "lucide-react";
import type { ReactNode } from "react";
import type { CheckState } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";

/** Symbol und Farbe je Zustand einer Prüfung: Erfolg `added`, Fehler `deleted`, Warnung `warning`, laufend `muted` */
export const CHECK_ICON: Record<CheckState, { icon: ReactNode; className: string }> = {
  success: { icon: <CircleCheck aria-hidden="true" />, className: "text-added-foreground" },
  failure: { icon: <CircleX aria-hidden="true" />, className: "text-deleted-foreground" },
  error: { icon: <CircleX aria-hidden="true" />, className: "text-deleted-foreground" },
  warning: { icon: <CircleAlert aria-hidden="true" />, className: "text-warning-foreground" },
  pending: { icon: <CircleDot aria-hidden="true" />, className: "text-muted-foreground" },
};

/** Satz zum kombinierten Zustand im Merge-Panel */
export const CHECK_SUMMARY: Record<CheckState, () => string> = {
  success: m.checks_success,
  failure: m.checks_failure,
  error: m.checks_failure,
  warning: m.checks_warning,
  pending: m.checks_pending,
};

/** Kurzform für eine Zeile der Liste */
export const CHECK_SHORT: Record<CheckState, () => string> = {
  success: m.pull_checks_success,
  failure: m.pull_checks_failure,
  error: m.pull_checks_failure,
  warning: m.pull_checks_warning,
  pending: m.pull_checks_pending,
};
