import { Keyboard } from "lucide-react";
import { m } from "~/paraglide/messages.js";
import { Button } from "./ui/button.tsx";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog.tsx";

export const KBD = "min-w-6 rounded border border-border px-1.5 text-center font-mono text-xs";

type Keys = [string, string][];

/** Die Kürzel einer Liste (useListKeys) */
export const listKeys = (): Keys => [
  ["j", m.keys_next()],
  ["k", m.keys_previous()],
  ["Enter", m.keys_open()],
  ["o", m.keys_open_forgejo()],
  ["?", m.keys_help()],
];

/** Die Kürzel auf jeder Seite eines Repos (RepoKeys); `w` nur dort, wo es eine Ref-Auswahl gibt */
export const repoKeys = (): Keys => [
  ["t", m.keys_find_file()],
  ["w", m.keys_switch_ref()],
  ["?", m.keys_help()],
];

/** Der Dialog, den `?` öffnet; mit `button` auch ein Knopf mit Hinweis auf `?` */
export function KeyboardHelp({
  keys,
  open,
  setOpen,
  button = false,
}: {
  keys: Keys;
  open: boolean;
  setOpen: (open: boolean) => void;
  button?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {button ? (
        <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
          <Keyboard aria-hidden="true" />
          {m.keys_title()}
          <kbd className={KBD}>?</kbd>
        </Button>
      ) : null}
      <DialogContent className="flex max-w-sm flex-col gap-3 p-5">
        <DialogTitle className="text-base font-semibold">{m.keys_title()}</DialogTitle>
        <DialogDescription className="text-muted-foreground">{m.keys_description()}</DialogDescription>
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2">
          {keys.map(([key, text]) => (
            <div key={key} className="contents">
              <dt>
                <kbd className={KBD}>{key}</kbd>
              </dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
        <div className="flex justify-end pt-2">
          <DialogClose asChild>
            <Button variant="outline">{m.keys_close()}</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
