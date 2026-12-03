import { Fragment, type ReactNode } from "react";

const MARK = "\u0000";

/**
 * Setzt Elemente (Links) in einen übersetzten Satz: Der Text wird mit Platzhaltern erzeugt, die hier durch die Elemente
 * ersetzt werden. So bleibt die Wortstellung je Sprache im Text, auch wenn das Verb im Deutschen ans Ende rückt.
 */
export function interpolate<K extends string>(
  message: (marks: Record<K, string>) => string,
  parts: Record<K, ReactNode>,
): ReactNode {
  const keys = Object.keys(parts) as K[];
  const marks = Object.fromEntries(keys.map((key) => [key, `${MARK}${key}${MARK}`])) as Record<K, string>;
  return message(marks)
    .split(MARK)
    .map((piece, index) => (
      <Fragment key={index}>{index % 2 === 1 && piece in parts ? parts[piece as K] : piece}</Fragment>
    ));
}
