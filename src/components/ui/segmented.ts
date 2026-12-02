import { cn } from "~/lib/cn.ts";

/**
 * Umschalter zwischen Ansichten derselben Liste (offen/geschlossen, ungelesen/alle, eröffnet/zugewiesen): Links oder
 * Knöpfe nebeneinander, der aktive auf `muted`. Ein Muster für alle Listen, damit sie sich gleich bedienen.
 */
export function segmentClass(active: boolean, className?: string): string {
  return cn(
    "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 whitespace-nowrap [&_svg]:size-4",
    active ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
    className,
  );
}
