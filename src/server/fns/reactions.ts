import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { IssueReactions } from "../../lib/reactions.ts";
import { currentSession } from "../auth/session.ts";
import { changeReaction, loadReactions } from "../reactions.ts";
import { unwrap } from "./shared.ts";

/**
 * Reaktionen an Issues, Pull Requests und ihren Kommentaren. Lesen geht ohne Anmeldung, Umschalten im Namen der
 * angemeldeten Person; ob sie darf (gesperrtes Issue, blockiert), prüft Forgejo.
 */

/** Höchstens so viele Kommentare je Abfrage; die Seite fragt die letzten an (reactionCommentIds in src/lib/reactions.ts) */
export const REACTION_COMMENT_LIMIT = 50;

const name = z.string().min(1).max(100);
const issueSchema = z.object({ owner: name, repo: name, number: z.number().int().min(1) });
/** Namen aus gemoji; welche erlaubt sind, entscheidet Forgejo */
const content = z.string().min(1).max(50);

export const getReactions = createServerFn({ method: "GET" })
  .validator(issueSchema.extend({ comments: z.array(z.number().int().min(1)).max(REACTION_COMMENT_LIMIT) }))
  .handler(
    async ({ data }): Promise<IssueReactions> =>
      unwrap(await loadReactions(data.owner, data.repo, data.number, data.comments)),
  );

/** Setzt (`add`) oder entfernt die eigene Reaktion am Issue oder, mit `commentId`, an einem seiner Kommentare */
export const toggleReaction = createServerFn({ method: "POST" })
  .validator(issueSchema.extend({ commentId: z.number().int().min(1).optional(), content, add: z.boolean() }))
  .handler(async ({ data }): Promise<void> => {
    if (!(await currentSession())) unwrap({ ok: false, error: "forbidden" });
    unwrap(await changeReaction(data, data.content, data.add));
  });
