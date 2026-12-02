import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** Klassen zusammenführen; spätere Tailwind-Klassen gewinnen (wie in shadcn/ui) */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
