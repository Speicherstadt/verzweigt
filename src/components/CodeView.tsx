import { useEffect, useState } from "react";
import { formatLineRange, type LineRange, parseLineRange, selectLine } from "~/lib/paths.ts";
import { m } from "~/paraglide/messages.js";

/**
 * Code mit Zeilennummern. Die Zeilen sind fertiges HTML von Shiki (src/server/highlight.ts). Ein Klick auf eine Nummer
 * markiert die Zeile und setzt #L10, mit Umschalt einen Bereich #L10-L20; beim Laden springt die Ansicht dorthin.
 */
export function CodeView({ lines }: { lines: string[] }) {
  const [range, setRange] = useState<LineRange | undefined>(undefined);
  useEffect(() => {
    const read = () => {
      const next = parseLineRange(window.location.hash);
      setRange(next);
      if (next) document.getElementById(`L${next.start}`)?.scrollIntoView({ block: "center" });
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const select = (line: number, extend: boolean) => {
    const next = selectLine(range, line, extend);
    setRange(next);
    history.replaceState(history.state, "", formatLineRange(next));
  };
  const width = String(lines.length).length;
  return (
    <div className="overflow-x-auto py-2 font-mono text-[12.5px] leading-5">
      <table className="w-full border-collapse">
        <tbody>
          {lines.map((html, index) => {
            const line = index + 1;
            const selected = range ? line >= range.start && line <= range.end : false;
            return (
              <tr key={line} id={`L${line}`} className="code-row scroll-mt-20" data-selected={selected || undefined}>
                <td className="w-0 select-none px-0 align-top">
                  <a
                    href={`#L${line}`}
                    onClick={(event) => {
                      event.preventDefault();
                      select(line, event.shiftKey);
                    }}
                    aria-label={m.line_number({ line: String(line) })}
                    style={{ minWidth: `${width + 2}ch` }}
                    className="block pr-4 pl-4 text-right text-muted-foreground hover:text-foreground"
                  >
                    {line}
                  </a>
                </td>
                {/* biome-ignore lint/security/noDangerouslySetInnerHtml: von Shiki erzeugt, Text ist escaped */}
                <td className="code-line whitespace-pre pr-4" dangerouslySetInnerHTML={{ __html: html || " " }} />
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
