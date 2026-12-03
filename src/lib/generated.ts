/**
 * Erzeugte Dateien wie in Forgejo: Zuerst entscheidet das Attribut `linguist-generated` aus `.gitattributes`, ist es
 * nicht gesetzt, der Name (GetDiffFull in services/gitdiff/gitdiff.go; Werte nach GitAttribute.Bool in
 * modules/git/repo_attribute.go). Forgejo fragt `git check-attr` am Kopf; Verzweigt liest über die API nur die
 * `.gitattributes` im Wurzelverzeichnis.
 */

/** Endungen aus go-enry v2.9.6 (data.GeneratedCodeExtensions), die analyze.IsGenerated in Forgejo prüft */
const GENERATED_EXTENSIONS = new Set([".nib", ".xcworkspacedata", ".xcuserstate"]);

/** Namen aus go-enry v2.9.6 (data.GeneratedCodeNameMatchers in data/generated.go), in derselben Reihenfolge */
const GENERATED_NAMES: ((path: string) => boolean)[] = [
  /(?:^|\/)\.idea\//,
  /(^Pods|\/Pods)\//,
  /(^|\/)Carthage\/Build\//,
  /\.designer\.(cs|vb)$/i,
  /\.feature\.cs$/i,
  "node_modules/",
  /vendor\/([-0-9A-Za-z]+\.)+(com|edu|gov|in|me|net|org|fm|io)/,
  { end: "Gopkg.lock" },
  { end: "glide.lock" },
  { end: "poetry.lock" },
  { end: "pdm.lock" },
  { end: "uv.lock" },
  /(^|\/)(\w+\.)?esy.lock$/,
  { end: "deno.lock" },
  { end: "npm-shrinkwrap.json" },
  { end: "package-lock.json" },
  { end: "pnpm-lock.yaml" },
  /(^|\/)\.pnp\..*$/,
  "Godeps/",
  { end: "composer.lock" },
  /.\.zep\.(?:c|h|php)$/,
  { end: "Cargo.lock" },
  { end: "Cargo.toml.orig" },
  /(^|\/)flake\.lock$/,
  /(^|\/)MODULE\.bazel\.lock$/,
  { end: "Pipfile.lock" },
  /(?:^|\/)\.terraform\.lock\.hcl$/,
  "__generated__/",
  /_tlb\.pas$/i,
  /(?:^|\/)htmlcov\//,
  /(?:^|.*\/)\.sqlx\/query-.+\.json$/,
].map((matcher) => {
  if (matcher instanceof RegExp) return (path: string) => matcher.test(path);
  if (typeof matcher === "string") return (path: string) => path.includes(matcher);
  return (path: string) => path.endsWith(matcher.end);
});

/** Ob der Name allein eine Datei als erzeugt ausweist (analyze.IsGenerated in modules/analyze/generated.go) */
export function isGeneratedName(path: string): boolean {
  const base = path.slice(path.lastIndexOf("/") + 1);
  const dot = base.lastIndexOf(".");
  const extension = dot > 0 ? base.slice(dot).toLowerCase() : "";
  return GENERATED_EXTENSIONS.has(extension) || GENERATED_NAMES.some((matches) => matches(path));
}

/** Eine Zeile der `.gitattributes`, die `linguist-generated` setzt; `null` heißt: nicht festgelegt (`!attr`, kein Bool) */
export type GeneratedRule = { pattern: RegExp; value: boolean | null };

const ATTRIBUTE = "linguist-generated";

/** Wert eines Attributs nach GitAttribute.Bool: gesetzt oder "true" ist true, "-attr" oder "false" ist false */
function attributeValue(token: string): boolean | null | undefined {
  if (token === ATTRIBUTE) return true;
  if (token === `-${ATTRIBUTE}`) return false;
  if (token === `!${ATTRIBUTE}`) return null;
  if (token.startsWith(`${ATTRIBUTE}=`)) {
    const value = token.slice(ATTRIBUTE.length + 1);
    return value === "true" ? true : value === "false" ? false : null;
  }
  return undefined;
}

/** Glob aus gitattributes(5) (Regeln von gitignore) als regulärer Ausdruck über den ganzen Pfad */
export function globToRegExp(glob: string): RegExp {
  // Ohne Schrägstrich (außer am Ende) passt das Muster auf den Namen in jeder Tiefe, sonst ab der Wurzel
  const anchored = glob.replace(/\/$/, "").includes("/");
  const pattern = glob.replace(/^\//, "");
  let source = "";
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i] ?? "";
    if (pattern.startsWith("**/", i) && (i === 0 || pattern[i - 1] === "/")) {
      source += "(?:.*/)?";
      i += 2;
    } else if (pattern.startsWith("/**", i) && i + 3 === pattern.length) {
      source += "/.*";
      i += 2;
    } else if (char === "*") source += "[^/]*";
    else if (char === "?") source += "[^/]";
    else if (char === "[") {
      const end = pattern.indexOf("]", i + 2);
      if (end === -1) source += "\\[";
      else {
        source += `[${pattern
          .slice(i + 1, end)
          .replace(/^!/, "^")
          .replace(/\\/g, "\\\\")}]`;
        i = end;
      }
    } else if (char === "\\" && i + 1 < pattern.length) {
      source += (pattern[i + 1] ?? "").replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
      i++;
    } else source += char.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  }
  return new RegExp(`${anchored ? "^" : "(?:^|/)"}${source}$`);
}

/** Die Zeilen einer `.gitattributes`, die `linguist-generated` betreffen; Makros (`[attr]`) zählen nicht */
export function parseGitattributes(text: string): GeneratedRule[] {
  const rules: GeneratedRule[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith("[attr]")) continue;
    const [glob = "", ...tokens] = line.split(/\s+/);
    // Negative Muster sind in .gitattributes verboten und werden von git übergangen
    if (glob.startsWith("!")) continue;
    const values = tokens.map(attributeValue).filter((value) => value !== undefined);
    if (values.length === 0) continue;
    rules.push({ pattern: globToRegExp(glob.replace(/^"(.*)"$/, "$1")), value: values.at(-1) ?? null });
  }
  return rules;
}

/** Ob eine Datei als erzeugt gilt: die letzte passende Zeile der `.gitattributes` entscheidet, sonst der Name */
export function isGenerated(path: string, rules: GeneratedRule[]): boolean {
  const rule = rules.findLast((candidate) => candidate.pattern.test(path));
  return rule?.value ?? isGeneratedName(path);
}
