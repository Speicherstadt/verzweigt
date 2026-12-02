import type { ComponentProps } from "react";
import { cn } from "~/lib/cn.ts";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-9 w-full min-w-0 rounded-md border border-border bg-surface px-3 text-sm placeholder:text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}
