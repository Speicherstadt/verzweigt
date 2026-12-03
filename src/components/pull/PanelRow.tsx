import type { ReactNode } from "react";
import { cn } from "~/lib/cn.ts";

/** Eine Zeile im Merge-Panel: Symbol in der Farbe des Zustands, daneben Text und Bedienung */
export function PanelRow({ icon, className, children }: { icon: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <span className={cn("mt-0.5 shrink-0 [&_svg]:size-4", className)}>{icon}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">{children}</div>
    </div>
  );
}
