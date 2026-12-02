/** Welche Datei der Wurzel als README gilt: Markdown vor Text, wie Forgejo (routers/web/repo/view.go, findReadmeFile) */
const README = /^readme(\.(md|markdown|mdown|mkd|txt|rst|org))?$/i;
const MARKDOWN = /\.(md|markdown|mdown|mkd)$/i;

export function pickReadme(names: string[]): string | undefined {
  const candidates = names.filter((name) => README.test(name));
  return candidates.find((name) => MARKDOWN.test(name)) ?? candidates[0];
}
