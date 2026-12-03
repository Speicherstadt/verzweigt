import {
  CircleAlert,
  CircleCheck,
  CircleDot,
  CircleHelp,
  CircleMinus,
  CircleSlash,
  CircleX,
  Clock,
  type LucideIcon,
} from "lucide-react";
import type { RunStatus } from "~/lib/action-types.ts";
import { cn } from "~/lib/cn.ts";
import { m } from "~/paraglide/messages.js";

/** Symbol und Farbe je Zustand, nur Tokens (DESIGN.md): added für Erfolg, deleted für Fehler, warning für Laufendes */
const STATUS: Record<RunStatus, { icon: LucideIcon; className: string; label: () => string }> = {
  success: { icon: CircleCheck, className: "text-added-foreground", label: m.actions_status_success },
  failure: { icon: CircleX, className: "text-deleted-foreground", label: m.actions_status_failure },
  running: { icon: CircleDot, className: "text-warning-foreground", label: m.actions_status_running },
  waiting: { icon: Clock, className: "text-muted-foreground", label: m.actions_status_waiting },
  blocked: { icon: CircleAlert, className: "text-warning-foreground", label: m.actions_status_blocked },
  cancelled: { icon: CircleSlash, className: "text-muted-foreground", label: m.actions_status_cancelled },
  skipped: { icon: CircleMinus, className: "text-muted-foreground", label: m.actions_status_skipped },
  unknown: { icon: CircleHelp, className: "text-muted-foreground", label: m.actions_status_unknown },
};

export const statusLabel = (status: RunStatus) => STATUS[status].label();

/** Zustand als Symbol, der Name für Screenreader und im Tooltip; keine Animation, auch nicht beim Laufen */
export function RunStatusIcon({ status, className }: { status: RunStatus; className?: string }) {
  const { icon: Icon, className: tone, label } = STATUS[status];
  return (
    <span className={cn("inline-flex shrink-0", tone, className)} title={label()}>
      <Icon aria-hidden="true" className="size-4" />
      <span className="sr-only">{label()}</span>
    </span>
  );
}
