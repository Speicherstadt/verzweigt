import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { compareSplat } from "~/lib/compare.ts";
import { m } from "~/paraglide/messages.js";
import { RefMenu } from "../RefPicker.tsx";

/** Basis ← Kopf: zwei Auswahlen nur mit Branches (ein Pull Request verbindet Branches); eine Wahl führt zur URL des neuen Vergleichs */
export function CompareRefs({ owner, repo, base, head }: { owner: string; repo: string; base: string; head: string }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState<"base" | "head" | null>(null);
  const go = (next: { base: string; head: string }) => {
    setOpen(null);
    void navigate({
      to: "/$owner/$repo/compare/$",
      params: { owner, repo, _splat: compareSplat(next.base, next.head) },
    });
  };
  const menu = (side: "base" | "head") => (
    <RefMenu
      owner={owner}
      repo={repo}
      current={{ ref: side === "base" ? base : head, kind: "branch" }}
      label={side === "base" ? m.compare_base() : m.compare_head()}
      open={open === side}
      onOpenChange={(next) => setOpen(next ? side : null)}
      onPick={(ref) => go(side === "base" ? { base: ref, head } : { base, head: ref })}
      branchesOnly
    />
  );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-muted-foreground">{m.compare_base()}</span>
      {menu("base")}
      <ArrowLeft aria-hidden="true" className="size-4 text-muted-foreground" />
      <span className="text-muted-foreground">{m.compare_head()}</span>
      {menu("head")}
    </div>
  );
}
