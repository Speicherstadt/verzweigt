import { createContext, useContext } from "react";

/** Ob die Befehlspalette offen ist; AppShell hält den Zustand, Sidebar und Tastenkürzel ändern ihn */
export const PaletteContext = createContext<{ open: boolean; setOpen: (open: boolean) => void }>({
  open: false,
  setOpen: () => {},
});

export const usePalette = () => useContext(PaletteContext);
