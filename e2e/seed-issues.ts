/**
 * Testdaten für Phase 2: alice darf in acme/showcase schreiben und acme/secret lesen; Labels, Meilensteine, Issues mit
 * Kommentaren und eine Benachrichtigung für alice. Läuft auch auf einem wiederverwendeten Container, solange showcase
 * noch keine Labels hat.
 */
import type { Forgejo } from "./forgejo.ts";
import { client, SEED } from "./seed.ts";

export const ISSUES = {
  /** Offen, Label bug, Meilenstein v1.0, Kommentare von alice und dem Administrator */
  crash: { number: 1, title: "Crash when the input is empty" },
  /** Offen, von alice, Label enhancement; der Kommentar des Administrators ergibt eine Benachrichtigung für alice */
  darkMode: { number: 2, title: "Support a dark theme" },
  /** Geschlossen, Label documentation */
  typo: { number: 3, title: "Typo in the guide" },
  milestone: "v1.0",
} as const;

const LABELS = [
  { name: "bug", color: "#d73a4a", description: "Something isn't working" },
  { name: "enhancement", color: "#a2eeef", description: "New feature or request" },
  { name: "documentation", color: "#0075ca", description: "Improvements to the docs" },
];

export async function seedIssues(forgejo: Forgejo): Promise<void> {
  const admin = client(forgejo);
  const alice = client(forgejo, SEED.user);
  const repo = `/repos/${SEED.org}/${SEED.repo}`;
  const existing = await admin<unknown[]>("GET", `${repo}/labels`);
  if (existing.length > 0) return;

  await admin("PUT", `${repo}/collaborators/${SEED.user}`, { permission: "write" });
  await admin("PUT", `/repos/${SEED.org}/${SEED.private}/collaborators/${SEED.user}`, { permission: "read" });

  const labels: Record<string, number> = {};
  for (const label of LABELS) {
    labels[label.name] = (await admin<{ id: number }>("POST", `${repo}/labels`, label)).id;
  }
  const milestone = await admin<{ id: number }>("POST", `${repo}/milestones`, {
    title: ISSUES.milestone,
    description: "First stable release",
    due_on: "2026-12-31T00:00:00Z",
  });
  const old = await admin<{ id: number }>("POST", `${repo}/milestones`, { title: "v0.9", description: "Preview" });
  await admin("PATCH", `${repo}/milestones/${old.id}`, { state: "closed" });

  await admin("POST", `${repo}/issues`, {
    title: ISSUES.crash.title,
    body: "Running `showcase` without input crashes:\n\n```\nTypeError: cannot read properties of undefined\n```\n\nExpected: a helpful message.",
    labels: [labels.bug],
    milestone: milestone.id,
  });
  await alice("POST", `${repo}/issues/${ISSUES.crash.number}/comments`, { body: "I can reproduce this on **main**." });
  await admin("POST", `${repo}/issues/${ISSUES.crash.number}/comments`, { body: "Thanks, looking into it." });

  await alice("POST", `${repo}/issues`, {
    title: ISSUES.darkMode.title,
    body: "A dark theme would be easier on the eyes.",
    labels: [labels.enhancement],
  });
  // Antwort auf das Issue von alice: Sie bekommt eine Benachrichtigung
  await admin("POST", `${repo}/issues/${ISSUES.darkMode.number}/comments`, { body: "Good idea, PRs welcome." });
  await admin("POST", `${repo}/issues`, {
    title: ISSUES.typo.title,
    body: "“recieve” should be “receive”.",
    labels: [labels.documentation],
  });
  await admin("PATCH", `${repo}/issues/${ISSUES.typo.number}`, { state: "closed" });
}
