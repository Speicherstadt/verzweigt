import { m } from "~/paraglide/messages.js";
import { Skeleton } from "./ui/skeleton.tsx";

/** Ladezustand einer Seite: Kopf und Liste als Platzhalter */
export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-6 px-6 py-7 md:px-9" aria-busy="true">
      <span className="sr-only" role="status">
        {m.loading()}
      </span>
      <Skeleton className="h-7 w-64" />
      <Skeleton className="h-4 w-96 max-w-full" />
      <ListSkeleton rows={8} />
    </div>
  );
}

export function ListSkeleton({ rows }: { rows: number }) {
  return (
    <div className="overflow-hidden rounded-lg border border-border">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3 border-b border-border-subtle px-4 py-3 last:border-0">
          <Skeleton className="size-8" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
