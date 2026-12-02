/** Zeichen von Verzweigt: ein Zweig, wie die Linien eines Git-Graphen */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={`flex size-[30px] shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground ${className ?? ""}`}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="6" cy="6" r="2" />
        <circle cx="6" cy="18" r="2" />
        <circle cx="18" cy="9" r="2" />
        <path d="M6 8v8M18 11c0 4-5 4-12 5" />
      </svg>
    </span>
  );
}
