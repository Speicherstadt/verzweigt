import { Link, useRouter } from "@tanstack/react-router";
import { CloudOff, FileQuestion, Hourglass, Lock, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { m } from "~/paraglide/messages.js";
import { errorCodeOf } from "~/server/forgejo/errors.ts";
import { Button } from "./ui/button.tsx";

/** Eine Fehlerseite ohne interne Details: was passiert ist und was man tun kann (ARCHITECTURE.md, Sicherheit) */
function Shell({
  icon,
  title,
  text,
  children,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-24 text-center" aria-live="polite">
      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground [&_svg]:size-6">
        {icon}
      </span>
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      <p className="text-muted-foreground">{text}</p>
      <div className="mt-2 flex gap-2">{children}</div>
    </section>
  );
}

export function NotFound() {
  return (
    <Shell icon={<FileQuestion aria-hidden="true" />} title={m.error_not_found_title()} text={m.error_not_found_text()}>
      <Button asChild variant="outline">
        <Link to="/">{m.error_back_home()}</Link>
      </Button>
    </Shell>
  );
}

export function ErrorState({ error }: { error: unknown }) {
  const router = useRouter();
  const code = errorCodeOf(error);
  const retry = (
    <Button variant="outline" onClick={() => router.invalidate()}>
      {m.error_retry()}
    </Button>
  );
  if (code === "not_found") return <NotFound />;
  if (code === "forbidden")
    return (
      <Shell icon={<Lock aria-hidden="true" />} title={m.error_forbidden_title()} text={m.error_forbidden_text()} />
    );
  if (code === "rate_limited")
    return (
      <Shell
        icon={<Hourglass aria-hidden="true" />}
        title={m.error_rate_limited_title()}
        text={m.error_rate_limited_text()}
      >
        {retry}
      </Shell>
    );
  if (code === "unavailable")
    return (
      <Shell
        icon={<CloudOff aria-hidden="true" />}
        title={m.error_unavailable_title()}
        text={m.error_unavailable_text()}
      >
        {retry}
      </Shell>
    );
  return (
    <Shell icon={<TriangleAlert aria-hidden="true" />} title={m.error_unknown_title()} text={m.error_unknown_text()}>
      {retry}
    </Shell>
  );
}
