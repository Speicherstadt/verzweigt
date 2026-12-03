import { Link, useMatchRoute } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { cn } from "~/lib/cn.ts";
import { m } from "~/paraglide/messages.js";
import { SETTINGS_SECTIONS } from "./sections.ts";

/**
 * Navigation der Einstellungen: ab `md` eine Spalte links, darunter eine Zeile, die sich waagerecht scrollen lässt
 * (wie die Tabs am Repo), damit sie auch auf dem Telefon nicht umbricht.
 */
export function SettingsNav({ owner, repo }: { owner: string; repo: string }) {
  const matchRoute = useMatchRoute();
  const list = useRef<HTMLUListElement>(null);
  const current = SETTINGS_SECTIONS.find((section) => matchRoute({ to: section.to }))?.key;
  // Auf dem Telefon die aktive Seite in der waagerechten Zeile sichtbar halten
  useEffect(() => {
    list.current?.querySelector(`[data-section="${current}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [current]);
  return (
    <nav aria-label={m.settings_nav_label()} className="md:w-52 md:shrink-0">
      <ul ref={list} className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 md:flex-col md:overflow-visible">
        {SETTINGS_SECTIONS.map((section) => {
          const active = section.key === current;
          return (
            <li key={section.key} className="shrink-0">
              <Link
                to={section.to}
                params={{ owner, repo }}
                data-section={section.key}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-9 items-center gap-2 rounded-md px-2.5 whitespace-nowrap [&_svg]:size-4",
                  active
                    ? "bg-muted font-medium text-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <section.icon aria-hidden="true" />
                {section.label()}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
