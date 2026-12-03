import { Keyboard } from "lucide-react";
import { m } from "~/paraglide/messages.js";
import { Button } from "./ui/button.tsx";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog.tsx";

const KBD = "min-w-6 rounded border border-border px-1.5 text-center font-mono text-xs";

/** Die Kürzel einer Liste (useListKeys): Knopf mit Hinweis auf `?` und der Dialog, den `?` ebenso öffnet */
export function KeyboardHelp({ open, setOpen }: { open: boolean; setOpen: (open: boolean) => void }) {
  const keys: [string, string][] = [
    ["j", m.keys_next()],
    ["k", m.keys_previous()],
    ["Enter", m.keys_open()],
    ["o", m.keys_open_forgejo()],
    ["?", m.keys_help()],
  ];
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Keyboard aria-hidden="true" />
        {m.keys_title()}
        <kbd className={KBD}>?</kbd>
      </Button>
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
