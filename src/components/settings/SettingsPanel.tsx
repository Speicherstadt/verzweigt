import { type FormEvent, type ReactNode, useId, useState } from "react";
import { cn } from "~/lib/cn.ts";
import { m } from "~/paraglide/messages.js";
import { Button, type ButtonProps } from "../ui/button.tsx";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog.tsx";

/** Bausteine der Einstellungen: Abschnitt als Karte, Formular mit Speichern, Bestätigung vor dem Entfernen */

export function SettingsPanel({
  title,
  description,
  actions,
  tone = "default",
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  /** `danger` für die Gefahrenzone: Rahmen in `deleted-foreground` */
  tone?: "default" | "danger";
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={cn(
        "overflow-hidden rounded-xl border bg-surface",
        tone === "danger" ? "border-deleted-foreground/50" : "border-border",
      )}
    >
      <header className="flex flex-wrap items-start gap-3 border-b border-border px-4 py-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 id={id} className={cn("font-semibold", tone === "danger" && "text-deleted-foreground")}>
            {title}
          </h3>
          {description ? <p className="text-muted-foreground">{description}</p> : null}
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}

/** Zeile unter einem Formular: Meldung links, Knopf rechts */
export function FormFooter({ error, done, children }: { error: string | null; done?: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-3">
      {error ? (
        <p role="alert" className="mr-auto text-deleted-foreground">
          {error}
        </p>
      ) : done ? (
        <p role="status" className="mr-auto text-muted-foreground">
          {m.settings_saved()}
        </p>
      ) : null}
      {children}
    </div>
  );
}

/** Ein Abschnitt mit einem Formular und „Speichern“, das erst bei einer Änderung aktiv wird */
export function FormSection({
  title,
  description,
  onSubmit,
  dirty,
  pending,
  error,
  done,
  children,
}: {
  title: string;
  description?: string;
  onSubmit: () => void;
  dirty: boolean;
  pending: boolean;
  error: string | null;
  done: boolean;
  children: ReactNode;
}) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (dirty && !pending) onSubmit();
  };
  return (
    <SettingsPanel title={title} description={description}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4 p-4">
        {children}
        <FormFooter error={error} done={done && !dirty}>
          <Button type="submit" disabled={!dirty || pending}>
            {m.settings_save()}
          </Button>
        </FormFooter>
      </form>
    </SettingsPanel>
  );
}

/** Knopf, der vor dem Ausführen in einem Dialog nachfragt */
export function ConfirmButton({
  title,
  text,
  confirmLabel,
  onConfirm,
  children,
  ...button
}: {
  title: string;
  text: string;
  confirmLabel: string;
  onConfirm: () => void;
  children: ReactNode;
} & Omit<ButtonProps, "onClick" | "children">) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant="danger" size="sm" {...button} onClick={() => setOpen(true)}>
        {children}
      </Button>
      <DialogContent className="flex max-w-md flex-col gap-3 p-5">
        <DialogTitle className="text-base font-semibold">{title}</DialogTitle>
        <DialogDescription className="text-muted-foreground">{text}</DialogDescription>
        <div className="flex justify-end gap-2 pt-2">
          <DialogClose asChild>
            <Button variant="outline">{m.settings_cancel()}</Button>
          </DialogClose>
          <Button
            variant="danger"
            onClick={() => {
              setOpen(false);
              onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
