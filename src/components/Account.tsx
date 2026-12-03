import { Link, useRouterState } from "@tanstack/react-router";
import { LogIn, LogOut, Settings, UserRound } from "lucide-react";
import type { Viewer } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { Avatar } from "./Avatar.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu.tsx";

/** Pfad der aktuellen Seite, damit An- und Abmelden dorthin zurückführen */
const useCurrentPath = () => useRouterState({ select: (state) => state.location.href });

/**
 * Unten in der Seitenleiste: angemeldet die Person mit Menü (Profil, Einstellungen, Abmelden), sonst „Anmelden“, falls die Instanz
 * es eingerichtet hat. An- und Abmelden sind echte Navigationen, keine Router-Links: Sie laden die Seite neu, damit
 * keine Daten der vorigen Sitzung im Cache bleiben.
 */
export function Account({ viewer, loginEnabled }: { viewer: Viewer | null; loginEnabled: boolean }) {
  const path = useCurrentPath();
  if (!viewer) {
    if (!loginEnabled) return null;
    return (
      <a
        href={`/auth/login?redirect=${encodeURIComponent(path)}`}
        className="flex items-center gap-2.5 rounded-md px-2.5 py-[7px] font-medium text-foreground hover:bg-muted"
      >
        <LogIn aria-hidden="true" className="size-4" />
        {m.sign_in()}
      </a>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex w-full min-w-0 items-center gap-2.5 rounded-md px-1.5 py-1.5 text-left hover:bg-muted">
        <Avatar src={viewer.avatar} name={viewer.login} size={26} />
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="truncate font-medium">{viewer.fullName || viewer.login}</span>
          {viewer.fullName ? <span className="truncate text-xs text-muted-foreground">{viewer.login}</span> : null}
        </span>
        <span className="sr-only">{m.account_menu()}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="w-56">
        <DropdownMenuLabel>{m.account_signed_in_as({ login: viewer.login })}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/$owner" params={{ owner: viewer.login }}>
            <UserRound aria-hidden="true" />
            {m.account_profile()}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/user/settings/actions">
            <Settings aria-hidden="true" />
            {m.account_settings()}
          </Link>
        </DropdownMenuItem>
        <form method="post" action="/auth/logout">
          <input type="hidden" name="redirect" value={path} />
          {/* Radix schließt das Menü beim Auswählen und entfernt das Formular, bevor der Browser es abschickt; daher
              offen lassen und selbst abschicken */}
          <DropdownMenuItem
            asChild
            onSelect={(event) => {
              event.preventDefault();
              (event.currentTarget as HTMLElement).closest("form")?.requestSubmit();
            }}
          >
            <button type="submit" className="w-full">
              <LogOut aria-hidden="true" />
              {m.sign_out()}
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
