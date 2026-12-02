import { useEffect, useState } from "react";

/** Ob gerade dunkel angezeigt wird (data-mode am <html> oder System); auf dem Server hell */
export function useDark(): boolean {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => {
      const mode = document.documentElement.dataset.mode;
      setDark(mode === "dark" || (mode !== "light" && media.matches));
    };
    update();
    media.addEventListener("change", update);
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-mode"] });
    return () => {
      media.removeEventListener("change", update);
      observer.disconnect();
    };
  }, []);
  return dark;
}
