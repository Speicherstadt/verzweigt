import { useSuspenseQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { cn } from "~/lib/cn.ts";
import { forgejoUrl, type Page } from "~/lib/forgejo-links.ts";
import { appInfoQuery } from "~/queries/index.ts";
import { buttonVariants } from "./ui/button.tsx";

/**
 * Link zu einem Schritt, der nur im Forgejo-UI geht (ARCHITECTURE.md, Abgrenzung); `label` nennt den Schritt („In
 * Forgejo lösen“, „Ganzes Log in Forgejo“, „In Forgejo bearbeiten“).
 */
export function OpenInForgejo({
  page,
  className,
  label,
  "aria-label": ariaLabel,
}: {
  page: Page;
  className?: string;
  label: string;
  "aria-label"?: string;
}) {
  const { data: app } = useSuspenseQuery(appInfoQuery());
  return (
    <a
      href={forgejoUrl(app.forgejoUrl, page)}
      aria-label={ariaLabel}
      className={cn(buttonVariants({ variant: "outline", size: "sm" }), className)}
    >
      <ExternalLink aria-hidden="true" />
      {label}
    </a>
  );
}
