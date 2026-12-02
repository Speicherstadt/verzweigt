import { useState } from "react";
import { cn } from "~/lib/cn.ts";
import { initials } from "~/lib/format.ts";

/**
 * Avatar über den Proxy von Verzweigt (/api/avatar), damit der Browser nicht selbst bei Forgejo lädt; ohne Bild oder bei
 * einem Fehler die Initialen.
 */
export function Avatar({
  src,
  name,
  size = 28,
  square = false,
  className,
}: {
  src?: string;
  name: string;
  size?: number;
  square?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const shape = square ? "rounded-md" : "rounded-full";
  const style = { width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.38)) };
  if (!src || failed) {
    return (
      <span
        aria-hidden="true"
        style={style}
        className={cn(
          "flex shrink-0 items-center justify-center border border-border bg-muted font-semibold",
          shape,
          className,
        )}
      >
        {initials(name)}
      </span>
    );
  }
  return (
    <img
      src={`/api/avatar?url=${encodeURIComponent(src)}`}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      onError={() => setFailed(true)}
      style={style}
      className={cn("shrink-0 border border-border bg-muted object-cover", shape, className)}
    />
  );
}
