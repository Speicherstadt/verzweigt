import { useSuspenseQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { cn } from "~/lib/cn.ts";
import { forgejoUrl, type Page } from "~/lib/forgejo-links.ts";
import { m } from "~/paraglide/messages.js";
import { appInfoQuery } from "~/queries/index.ts";
import { buttonVariants } from "./ui/button.tsx";

/**
 * „In Forgejo öffnen“: dieselbe Seite im Forgejo-UI, einmal auf jeder Seite (ARCHITECTURE.md, Abgrenzung). Ein Hinweis
 * auf einen Schritt, der nur in Forgejo geht, nennt ihn mit `label`, damit der Link vom Seitenlink zu unterscheiden ist.
 */
export function OpenInForgejo({
  page,
  className,
  label = m.open_in_forgejo(),
  "aria-label": ariaLabel,
}: {
  page: Page;
  className?: string;
  label?: string;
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
