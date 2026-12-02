import { formatDate, formatRelative } from "~/lib/format.ts";
import { getLocale } from "~/paraglide/runtime.js";

/** Relative Zeit mit dem Datum als Tooltip; Server und Browser können um Sekunden abweichen */
export function RelativeTime({ iso }: { iso: string }) {
  const locale = getLocale();
  return (
    <time dateTime={iso} title={formatDate(iso, locale)} suppressHydrationWarning>
      {formatRelative(iso, new Date(), locale)}
    </time>
  );
}
