import { useMatchRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { Page } from "~/lib/forgejo-links.ts";
import { OpenInForgejo } from "../OpenInForgejo.tsx";
import { SettingsNav } from "./SettingsNav.tsx";
import type { NavSection } from "./sections.ts";

/**
 * Rahmen der Einstellungen einer Organisation oder der angemeldeten Person: Kopf mit Name und „In Forgejo öffnen“
 * (auf die Unterseite, auf der man ist), darunter Navigation und Seite wie bei einem Repo
 */
export function SettingsFrame({
  heading,
  sections,
  params,
  forgejoPage,
  children,
}: {
  heading: ReactNode;
  sections: readonly NavSection[];
  params: Record<string, string>;
  forgejoPage: (section: string) => Page;
  children: ReactNode;
}) {
  const matchRoute = useMatchRoute();
  const section = sections.find((entry) => matchRoute({ to: entry.to as never }))?.forgejo ?? "";
  return (
    <div className="flex flex-col gap-6 px-6 pt-7 pb-12 md:px-9">
      <header className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">{heading}</div>
        <OpenInForgejo page={forgejoPage(section)} />
      </header>
      <div className="flex flex-col gap-6 md:flex-row">
        <SettingsNav sections={sections} params={params} />
        <div className="flex min-w-0 max-w-4xl flex-1 flex-col gap-6">{children}</div>
      </div>
    </div>
  );
}
