import type { ReactNode } from "react";

/** Leerer Zustand einer Liste oder Seite: Symbol, Titel, ein Satz */
export function EmptyState({
  icon,
  title,
  text,
  children,
}: {
  icon: ReactNode;
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground [&_svg]:size-5">
        {icon}
      </span>
      <p className="font-medium">{title}</p>
      {text ? <p className="max-w-sm text-muted-foreground">{text}</p> : null}
      {children}
    </div>
  );
}
