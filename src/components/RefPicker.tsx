import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Check, ChevronDown, GitBranch, GitCommitHorizontal, Tag } from "lucide-react";
import { useEffect, useState } from "react";
import { shortSha } from "~/lib/format.ts";
import { joinSplat } from "~/lib/paths.ts";
import type { RefInfo } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { refsQuery } from "~/queries/index.ts";
import { useRepoKeys } from "./repo-keys.ts";
import { Button } from "./ui/button.tsx";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "./ui/command.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover.tsx";
import { useShortcuts } from "./use-shortcuts.ts";

type Target = "tree" | "blob" | "commits";

const ROUTES = {
  tree: "/$owner/$repo/tree/$",
  blob: "/$owner/$repo/blob/$",
  commits: "/$owner/$repo/commits/$",
} as const;

/**
 * Auswahl von Branch und Tag mit Suche; lädt die Liste erst beim Öffnen, `w` öffnet sie. Der Pfad bleibt beim Wechsel
 * erhalten, gibt es ihn im anderen Ref nicht, zeigt die Zielseite 404. Den Ref der Seite meldet sie der Dateisuche
 * (`t`, RepoKeys).
 */
export function RefPicker({
  owner,
  repo,
  current,
  path,
  target,
}: {
  owner: string;
  repo: string;
  current: RefInfo;
  path: string;
  target: Target;
}) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { data } = useQuery({ ...refsQuery({ owner, repo }), enabled: open });
  const { showRef } = useRepoKeys();
  useEffect(() => {
    showRef(current.ref);
    return () => showRef(null);
  }, [current.ref, showRef]);
  useShortcuts({ w: () => setOpen(true) });
  const Icon = current.kind === "tag" ? Tag : current.kind === "commit" ? GitCommitHorizontal : GitBranch;
  const label = current.kind === "commit" ? shortSha(current.ref) : current.ref;
  const go = (ref: string) => {
    setOpen(false);
    void navigate({ to: ROUTES[target], params: { owner, repo, _splat: joinSplat(ref, path) } });
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="max-w-56" aria-label={`${m.ref_switch()}: ${label}`}>
          <Icon aria-hidden="true" />
          <span className="truncate font-mono text-[12.5px]">{label}</span>
          <ChevronDown aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72">
        <Command>
          <CommandInput placeholder={m.ref_filter()} />
          <CommandList>
            {data ? (
              <CommandEmpty>{m.ref_none()}</CommandEmpty>
            ) : (
              <p className="px-3 py-6 text-center text-muted-foreground">{m.loading()}</p>
            )}
            {data && data.branches.length > 0 ? (
              <CommandGroup heading={m.ref_branches()}>
                {data.branches.map((branch) => (
                  <CommandItem key={`b:${branch}`} value={`branch ${branch}`} onSelect={() => go(branch)}>
                    <GitBranch aria-hidden="true" />
                    <span className="flex-1 truncate font-mono text-[12.5px]">{branch}</span>
                    {branch === current.ref ? <Check aria-hidden="true" /> : null}
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {data && data.tags.length > 0 ? (
              <CommandGroup heading={m.ref_tags()}>
                {data.tags.map((tag) => (
                  <CommandItem key={`t:${tag}`} value={`tag ${tag}`} onSelect={() => go(tag)}>
                    <Tag aria-hidden="true" />
                    <span className="flex-1 truncate font-mono text-[12.5px]">{tag}</span>
                    {tag === current.ref ? <Check aria-hidden="true" /> : null}
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {data?.more ? <p className="px-3 py-2 text-xs text-muted-foreground">{m.ref_more()}</p> : null}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
