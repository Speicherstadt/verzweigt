import { useSuspenseQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { cn } from "~/lib/cn.ts";
import { forgejoUrl, type Page } from "~/lib/forgejo-links.ts";
import { m } from "~/paraglide/messages.js";
import { appInfoQuery } from "~/queries/index.ts";
import { buttonVariants } from "./ui/button.tsx";

/** „In Forgejo öffnen“: dieselbe Seite im Forgejo-UI, auf jeder Seite (ARCHITECTURE.md, Abgrenzung) */
export function OpenInForgejo({ page, className }: { page: Page; className?: string }) {
  const { data: app } = useSuspenseQuery(appInfoQuery());
  return (
    <a
      href={forgejoUrl(app.forgejoUrl, page)}
      className={cn(buttonVariants({ variant: "outline", size: "sm" }), className)}
    >
      <ExternalLink aria-hidden="true" />
      {m.open_in_forgejo()}
    </a>
  );
}
