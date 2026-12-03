import { useBlocker } from "@tanstack/react-router";
import { useRef } from "react";
import { m } from "~/paraglide/messages.js";

/**
 * Fragt nach, bevor ein ungespeicherter Text durch Navigieren oder Schließen verloren geht. `release()` vor einer
 * gewollten Navigation (nach dem Speichern) aufrufen.
 */
export function useDraftGuard(dirty: boolean): { release: () => void } {
  const released = useRef(false);
  useBlocker({
    shouldBlockFn: () => !released.current && !window.confirm(m.draft_discard()),
    enableBeforeUnload: () => dirty && !released.current,
    disabled: !dirty,
  });
  return {
    release: () => {
      released.current = true;
    },
  };
}
