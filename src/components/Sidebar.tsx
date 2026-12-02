import { Link } from "@tanstack/react-router";
import { Compass, ExternalLink, Search } from "lucide-react";
import { useEffect, useState } from "react";
import type { Mode } from "~/lib/preferences.ts";
import { readRecent } from "~/lib/preferences.ts";
import type { AppInfo } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { Avatar } from "./Avatar.tsx";
import { LogoMark } from "./Logo.tsx";
import { Preferences } from "./Preferences.tsx";
import { usePalette } from "./palette-context.ts";

const SOURCE = "https://github.com/Speicherstadt/verzweigt";

/** Zuletzt angesehene Repos, erst nach dem Hydrieren (localStorage gibt es nur im Browser) */
function Recent() {
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => {
    const update = () => setRecent(readRecent());
    update();
    window.addEventListener("verzweigt:recent", update);
    return () => window.removeEventListener("verzweigt:recent", update);
  }, []);
  if (recent.length === 0) return null;
  return (
    <div className="flex flex-col gap-0.5">
      <h2 className="px-2.5 pb-1.5 text-xs font-medium text-muted-foreground">{m.sidebar_recent()}</h2>
      {recent.map((fullName) => {
        const [owner = "", repo = ""] = fullName.split("/");
        return (
          <Link
            key={fullName}
            to="/$owner/$repo"
            params={{ owner, repo }}
            className="flex items-center gap-2.5 truncate rounded-md px-2.5 py-1.5 text-subtle-foreground hover:bg-muted"
          >
            <Avatar name={repo} size={18} square />
            <span className="truncate">{fullName}</span>
          </Link>
        );
      })}
    </div>
  );
}

export function SidebarContent({ app, mode }: { app: AppInfo; mode: Mode }) {
  const palette = usePalette();
  return (
    <div className="flex h-full flex-col gap-[18px] px-3 py-3.5">
      <Link to="/" className="flex items-center gap-2.5 rounded-md px-1.5 py-1">
        <LogoMark />
        <span className="flex min-w-0 flex-col leading-tight">
          {/* i18n-ignore: Produktname */}
          <span className="font-semibold">Verzweigt</span>
          <span className="truncate text-xs text-muted-foreground">{app.instance}</span>
        </span>
      </Link>
      <button
        type="button"
        onClick={() => palette.setOpen(true)}
        className="flex h-[34px] items-center gap-2 rounded-md border border-border bg-surface px-2.5 text-left text-muted-foreground"
      >
        <Search aria-hidden="true" className="size-[15px]" />
        <span className="flex-1">{m.search_placeholder()}</span>
        <kbd className="rounded border border-border px-1.5 font-mono text-[11px]">⌘K</kbd>
      </button>
      <nav aria-label={m.nav_main()} className="flex flex-col gap-0.5">
        <Link
          to="/"
          activeOptions={{ exact: true }}
          className="flex items-center gap-2.5 rounded-md px-2.5 py-[7px] text-subtle-foreground hover:bg-muted data-[status=active]:bg-muted data-[status=active]:font-medium data-[status=active]:text-foreground"
        >
          <Compass aria-hidden="true" className="size-4" />
          {m.nav_explore()}
        </Link>
        <a
          href={app.forgejoUrl}
          className="flex items-center gap-2.5 rounded-md px-2.5 py-[7px] text-subtle-foreground hover:bg-muted"
        >
          <ExternalLink aria-hidden="true" className="size-4" />
          {m.nav_forgejo()}
        </a>
      </nav>
      <Recent />
      <div className="mt-auto flex items-center gap-2 border-t border-border px-1 pt-2.5">
        <p className="flex-1 text-xs text-muted-foreground">
          {m.sidebar_footer()}{" "}
          <a href={SOURCE} className="underline underline-offset-2">
            {m.sidebar_source()}
          </a>{" "}
          · {app.version}
        </p>
        <Preferences initialMode={mode} />
      </div>
    </div>
  );
}
