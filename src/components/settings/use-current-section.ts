import { useMatchRoute } from "@tanstack/react-router";
import type { NavSection } from "./sections.ts";

/**
 * Der Abschnitt, in dem man ist: der längste Pfad, der zur Seite passt, damit auch eine Unterseite (ein Team unter
 * …/settings/teams) ihren Abschnitt findet und nicht die Startseite der Einstellungen
 */
export function useCurrentSection<T extends NavSection>(sections: readonly T[]): T | undefined {
  const matchRoute = useMatchRoute();
  return sections
    .filter((section) => matchRoute({ to: section.to as never, fuzzy: true }))
    .sort((a, b) => b.to.length - a.to.length)[0];
}
