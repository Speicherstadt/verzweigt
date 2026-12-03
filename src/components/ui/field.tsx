import { type ComponentProps, type ReactNode, useId } from "react";
import { cn } from "~/lib/cn.ts";

/**
 * Felder der Formulare (Einstellungen): Beschriftung über dem Feld, Hinweis darunter, Fehler als Text mit
 * aria-describedby. Native Elemente, damit Tastatur, Autofill und Screenreader ohne Zutun funktionieren.
 */

export const controlClass =
  "w-full min-w-0 rounded-md border border-border bg-surface px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-60";

type FieldProps = { label: string; hint?: string; error?: string | null; className?: string };

function FieldFrame({ id, label, hint, error, className, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-deleted-foreground">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const describedBy = (id: string, hint?: string, error?: string | null) =>
  [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;

export function TextField({ label, hint, error, className, ...props }: FieldProps & ComponentProps<"input">) {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error} className={className}>
      <input
        id={id}
        aria-describedby={describedBy(id, hint, error)}
        aria-invalid={error ? true : undefined}
        className={cn(controlClass, "h-9")}
        {...props}
      />
    </FieldFrame>
  );
}

export function TextAreaField({ label, hint, error, className, ...props }: FieldProps & ComponentProps<"textarea">) {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error} className={className}>
      <textarea
        id={id}
        aria-describedby={describedBy(id, hint, error)}
        aria-invalid={error ? true : undefined}
        className={cn(controlClass, "min-h-20 py-2")}
        {...props}
      />
    </FieldFrame>
  );
}

export function SelectField({ label, hint, error, className, ...props }: FieldProps & ComponentProps<"select">) {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error} className={className}>
      <select
        id={id}
        aria-describedby={describedBy(id, hint, error)}
        className={cn(controlClass, "h-9 px-2")}
        {...props}
      />
    </FieldFrame>
  );
}

/** Schalter mit Beschriftung und Hinweis; die ganze Zeile ist klickbar */
export function CheckboxField({
  label,
  hint,
  className,
  ...props
}: { label: string; hint?: string; className?: string } & Omit<ComponentProps<"input">, "type">) {
  const id = useId();
  return (
    <div className={cn("flex items-start gap-2.5", className)}>
      <input
        id={id}
        type="checkbox"
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="mt-0.5 size-4 shrink-0 accent-accent disabled:opacity-60"
        {...props}
      />
      <div className="flex flex-col gap-0.5">
        <label htmlFor={id} className={cn("font-medium", props.disabled && "text-muted-foreground")}>
          {label}
        </label>
        {hint ? (
          <p id={`${id}-hint`} className="text-xs text-muted-foreground">
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
}
