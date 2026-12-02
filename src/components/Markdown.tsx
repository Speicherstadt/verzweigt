/** Gesäubertes HTML aus src/server/markdown.ts; nie ungesäubertes HTML hier hineingeben */
export function Markdown({ html, className }: { html: string; className?: string }) {
  // biome-ignore lint/security/noDangerouslySetInnerHtml: auf dem Server mit sanitize-html gesäubert
  return <div className={`markdown ${className ?? ""}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
