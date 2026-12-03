import { useCallback, useEffect, useState } from "react";
import { type Draft, draftKey, parseDrafts } from "~/lib/review-drafts.ts";

function read(key: string): Draft[] {
  try {
    return parseDrafts(sessionStorage.getItem(key));
  } catch {
    return [];
  }
}

/** Ob im Browser Entwürfe für diesen Pull Request liegen, gelesen im Moment des Aufrufs (etwa beim Klick) */
export function hasStoredDrafts(owner: string, repo: string, number: number): boolean {
  return read(draftKey(owner, repo, number)).length > 0;
}

function write(key: string, drafts: Draft[]) {
  try {
    if (drafts.length === 0) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(drafts));
  } catch {
    // Ohne Speicher gehen Entwürfe beim Neuladen verloren
  }
}

/**
 * Zeilenkommentare des Reviews, das noch nicht abgeschickt ist. Sie bleiben im Browser (sessionStorage) bis zum
 * Absenden; Forgejo bekommt sie alle in einem Aufruf (submitReview).
 */
export function useReviewDrafts(owner: string, repo: string, number: number) {
  const key = draftKey(owner, repo, number);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  // Erst nach dem Rendern auf dem Client lesen, sonst unterschiede sich das HTML vom Server
  useEffect(() => setDrafts(read(key)), [key]);
  const update = useCallback(
    (change: (current: Draft[]) => Draft[]) =>
      setDrafts((current) => {
        const next = change(current);
        write(key, next);
        return next;
      }),
    [key],
  );
  return {
    drafts,
    add: (draft: Omit<Draft, "id">) => update((current) => [...current, { ...draft, id: crypto.randomUUID() }]),
    edit: (id: string, body: string) =>
      update((current) => current.map((draft) => (draft.id === id ? { ...draft, body } : draft))),
    remove: (id: string) => update((current) => current.filter((draft) => draft.id !== id)),
    removeAll: (ids: string[]) => update((current) => current.filter((draft) => !ids.includes(draft.id))),
  };
}

export type ReviewDrafts = ReturnType<typeof useReviewDrafts>;
