/**
 * Farben eines Labels: der Hintergrund aus Forgejo, die Schrift schwarz oder weiß, je nachdem, was mehr Kontrast hat
 * (relative Leuchtdichte nach WCAG 2). Eine der beiden erreicht auf jeder Farbe mindestens 4,58:1.
 */

const channel = (value: number) => {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

export function luminance(hex: string): number | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match?.[1]) return null;
  const n = Number.parseInt(match[1], 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export function labelColors(hex: string): { backgroundColor: string; color: string } | null {
  const lum = luminance(hex);
  if (lum === null) return null;
  const onBlack = (lum + 0.05) / 0.05;
  const onWhite = 1.05 / (lum + 0.05);
  return { backgroundColor: `#${hex.replace(/^#/, "")}`, color: onBlack >= onWhite ? "#000000" : "#ffffff" };
}
