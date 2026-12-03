/**
 * Reaktionen an Issues und Kommentaren. Forgejo speichert sie als Namen aus gemoji („+1“, „laugh“) und lässt nur die
 * Namen aus `[ui] REACTIONS` zu (setting.UI.Reactions in modules/setting/ui.go; die API nennt sie unter
 * `GET /settings/ui` als allowed_reactions und liefert nur diese, FindReactions in models/issues/reaction.go).
 */

export type Reaction = { content: string; login: string };

/** Reaktionen eines Issues und seiner Kommentare; `comments` nur für die geladenen Kommentare */
export type IssueReactions = {
  allowed: string[];
  issue: Reaction[];
  comments: Record<number, Reaction[]>;
};

/** Eine Reaktion mit Zahl, Personen und ob die angemeldete Person dabei ist */
export type ReactionGroup = { content: string; count: number; logins: string[]; mine: boolean };

/** Zeichen für die Namen der Standardliste und häufige weitere (gemoji); andere zeigt die Seite als :name: */
const EMOJI: Record<string, string> = {
  "+1": "👍",
  "-1": "👎",
  thumbsup: "👍",
  thumbsdown: "👎",
  laugh: "😄",
  smile: "😄",
  hooray: "🎉",
  tada: "🎉",
  confused: "😕",
  heart: "❤️",
  rocket: "🚀",
  eyes: "👀",
  fire: "🔥",
  clap: "👏",
  pray: "🙏",
  "100": "💯",
  thinking: "🤔",
  sparkles: "✨",
};

/** Das Zeichen einer Reaktion oder ihr Name als :name:, etwa für eigene Emojis der Instanz */
export const reactionEmoji = (content: string): string => EMOJI[content] ?? `:${content}:`;

/** Höchstens so viele Namen im Tooltip, der Rest als Zahl */
export const REACTION_NAMES_SHOWN = 10;

/**
 * Fasst Reaktionen je Art zusammen, in der Reihenfolge der erlaubten Liste wie in Forgejo; Arten, die nicht (mehr)
 * erlaubt sind, liefert Forgejo nicht und fallen hier hinten an.
 */
export function groupReactions(reactions: Reaction[], allowed: string[], viewer: string | null): ReactionGroup[] {
  const groups = new Map<string, ReactionGroup>();
  for (const { content, login } of reactions) {
    const group = groups.get(content) ?? { content, count: 0, logins: [], mine: false };
    group.count += 1;
    group.logins.push(login);
    if (viewer !== null && login === viewer) group.mine = true;
    groups.set(content, group);
  }
  const rank = (content: string) => {
    const index = allowed.indexOf(content);
    return index === -1 ? allowed.length : index;
  };
  return [...groups.values()].sort((a, b) => rank(a.content) - rank(b.content));
}

/** Die Namen für den Tooltip: die ersten zehn, dann wie viele noch */
export function reactionNames(logins: string[]): { names: string; more: number } {
  return {
    names: logins.slice(0, REACTION_NAMES_SHOWN).join(", "),
    more: Math.max(0, logins.length - REACTION_NAMES_SHOWN),
  };
}

/**
 * Die Kommentare, deren Reaktionen die Seite lädt: Die API liefert sie nur je Kommentar (GetIssueCommentReactions in
 * routers/api/v1/repo/issue_reaction.go), weder die Timeline noch die Kommentarliste enthalten sie. Damit eine lange
 * Unterhaltung nicht hunderte Anfragen auslöst, nur die letzten `limit` Kommentare.
 */
export function reactionCommentIds(items: { id: number; kind: string }[], limit: number): number[] {
  return items
    .filter((item) => item.kind === "comment")
    .map((item) => item.id)
    .slice(-limit);
}
