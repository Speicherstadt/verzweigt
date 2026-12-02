import { Languages, Monitor, Moon, Sun } from "lucide-react";
import { useState } from "react";
import { applyMode, type Mode } from "~/lib/preferences.ts";
import { m } from "~/paraglide/messages.js";
import { getLocale, type Locale, locales, setLocale } from "~/paraglide/runtime.js";
import { Button } from "./ui/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu.tsx";

const LANGUAGE_NAMES: Record<Locale, string> = { en: "English", de: "Deutsch" };

const modeLabel = (mode: Mode) => ({ system: m.mode_system(), light: m.mode_light(), dark: m.mode_dark() })[mode];

/** Hell/dunkel und Sprache in einem Menü; die Sprache lädt die Seite neu (Paraglide, Cookie) */
export function Preferences({ initialMode }: { initialMode: Mode }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const Icon = mode === "dark" ? Moon : mode === "light" ? Sun : Monitor;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={m.preferences_label()}>
          <Icon aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="top">
        <DropdownMenuLabel>{m.preferences_mode()}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={mode}
          onValueChange={(value) => {
            applyMode(value as Mode);
            setMode(value as Mode);
          }}
        >
          {(["system", "light", "dark"] as const).map((value) => (
            <DropdownMenuRadioItem key={value} value={value}>
              {modeLabel(value)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="flex items-center gap-1.5">
          <Languages aria-hidden="true" className="size-3.5" />
          {m.preferences_language()}
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup value={getLocale()} onValueChange={(value) => setLocale(value as Locale)}>
          {locales.map((locale) => (
            <DropdownMenuRadioItem key={locale} value={locale} lang={locale}>
              {LANGUAGE_NAMES[locale]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
