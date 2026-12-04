/**
 * Labels eines Repos oder einer Organisation verwalten, gemeinsam für Server und Browser. Die API ist auf beiden
 * Ebenen dieselbe (routers/api/v1/repo/label.go, routers/api/v1/org/label.go): Name, Farbe, Beschreibung, exklusiv
 * und archiviert.
 */

/** Wo Labels liegen: an einem Repo (/repos/{owner}/{repo}/labels) oder an einer Organisation (/orgs/{org}/labels) */
export type LabelScope = { kind: "repo"; owner: string; repo: string } | { kind: "org"; org: string };

/** Schlüssel der Liste in TanStack Query: beim Repo neben den Meilensteinen, bei der Organisation in den Einstellungen */
export function labelScopeKey(scope: LabelScope): readonly string[] {
  return scope.kind === "repo" ? ["labels", scope.owner, scope.repo] : ["org-settings", scope.org, "labels"];
}

/** Ein Label mit allem, was das Formular bearbeitet; `color` ohne „#“, wie die API sie liefert (ToLabel) */
export type ManagedLabel = {
  id: number;
  name: string;
  color: string;
  description: string;
  exclusive: boolean;
  archived: boolean;
};

export type LabelInput = Omit<ManagedLabel, "id">;

/** Längen wie im Formular von Forgejo (maxlength in templates/repo/issue/labels/edit_delete_label.tmpl) */
export const LABEL_NAME_MAX = 50;
export const LABEL_DESCRIPTION_MAX = 200;

/**
 * Farbe wie NormalizeColor (modules/label/label.go): Kleinbuchstaben, „#“ davor, drei Stellen werden sechs. Ohne
 * gültige Farbe null; Forgejo antwortet dann mit 422.
 */
export function normalizeColor(value: string): string | null {
  const color = value.trim().toLowerCase().replace(/^#/, "");
  if (/^[0-9a-f]{6}$/.test(color)) return `#${color}`;
  if (/^[0-9a-f]{3}$/.test(color)) return `#${[...color].map((c) => c + c).join("")}`;
  return null;
}

/**
 * Der Bereich eines exklusiven Labels: der Name bis zum letzten „/“, sonst leer (ExclusiveScope in
 * models/issues/label.go). Ein Issue trägt aus einem Bereich höchstens ein exklusives Label.
 */
export function exclusiveScope(name: string, exclusive: boolean): string {
  if (!exclusive) return "";
  const last = name.lastIndexOf("/");
  if (last <= 0 || last === name.length - 1) return "";
  return name.slice(0, last);
}

/**
 * Farben zur Auswahl, wie die Palette im Forgejo-UI (templates/repo/issue/label_precolors.tmpl). Die Schrift
 * auf dem Label wählt labelColors (src/lib/label.ts) nach Kontrast, jede Farbe ist damit lesbar.
 */
export const LABEL_PRESETS = [
  "#e11d21",
  "#eb6420",
  "#fbca04",
  "#009800",
  "#006b75",
  "#207de5",
  "#0052cc",
  "#5319e7",
  "#f6c6c7",
  "#fad8c7",
  "#fef2c0",
  "#bfe5bf",
  "#bfdadc",
  "#c7def8",
  "#bfd4f2",
  "#d4c5f9",
] as const;
