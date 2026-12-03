import { Check, Settings2 } from "lucide-react";
import type { ReactNode } from "react";
import { mutationErrorText } from "~/components/mutation-error.ts";
import { cn } from "~/lib/cn.ts";
import type { IssuePage } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { editIssue, setLabels } from "~/server/fns/issue-actions.ts";
import { Avatar } from "../Avatar.tsx";
import { LabelBadge } from "../IssueBits.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover.tsx";
import { useIssueAction } from "./use-issue-action.ts";

/** Labels, Meilenstein und Zuständige; mit Schreibrecht lassen sich Labels und Meilenstein setzen */
export function IssueSidebar({
  owner,
  repo,
  page,
  top,
}: {
  owner: string;
  repo: string;
  page: IssuePage;
  /** Abschnitte davor, etwa die Reviews eines Pull Requests */
  top?: ReactNode;
}) {
  const { issue, canTriage } = page;
  const key = { owner, repo, number: issue.number };
  const labels = useIssueAction(key, (ids: number[]) => setLabels({ data: { ...key, labels: ids } }));
  const milestone = useIssueAction(key, (id: number) => editIssue({ data: { ...key, milestone: id } }));
  const selected = new Set(issue.labels.map((label) => label.id));
  const toggleLabel = (id: number) =>
    labels.mutate(selected.has(id) ? [...selected].filter((other) => other !== id) : [...selected, id]);
  const error = labels.error ?? milestone.error;
  return (
    <aside className="flex flex-col gap-5 text-sm lg:w-64 lg:shrink-0">
      {top}
      <Section
        title={m.issue_sidebar_labels()}
        picker={
          canTriage ? (
            <Picker label={m.issue_sidebar_labels_edit()}>
              {page.labels.length === 0 ? <Empty>{m.issue_sidebar_no_repo_labels()}</Empty> : null}
              {page.labels.map((label) => (
                <Option
                  key={label.id}
                  checked={selected.has(label.id)}
                  disabled={labels.isPending}
                  onSelect={() => toggleLabel(label.id)}
                >
                  <LabelBadge label={label} />
                </Option>
              ))}
            </Picker>
          ) : null
        }
      >
        {issue.labels.length ? (
          <div className="flex flex-wrap gap-1.5">
            {issue.labels.map((label) => (
              <LabelBadge key={label.id} label={label} />
            ))}
          </div>
        ) : (
          <Empty>{m.issue_sidebar_no_labels()}</Empty>
        )}
      </Section>
      <Section
        title={m.issue_sidebar_milestone()}
        picker={
          canTriage ? (
            <Picker label={m.issue_sidebar_milestone_edit()}>
              {page.milestones.length === 0 ? <Empty>{m.issue_sidebar_no_repo_milestones()}</Empty> : null}
              {page.milestones.map((item) => {
                const checked = issue.milestone?.id === item.id;
                return (
                  <Option
                    key={item.id}
                    checked={checked}
                    disabled={milestone.isPending}
                    onSelect={() => milestone.mutate(checked ? 0 : item.id)}
                  >
                    {item.title}
                  </Option>
                );
              })}
            </Picker>
          ) : null
        }
      >
        {issue.milestone ? <span>{issue.milestone.title}</span> : <Empty>{m.issue_sidebar_no_milestone()}</Empty>}
      </Section>
      <Section title={m.issue_sidebar_assignees()}>
        {issue.assignees.length ? (
          <ul className="flex flex-col gap-1.5">
            {issue.assignees.map((person) => (
              <li key={person.login} className="flex items-center gap-2">
                <Avatar src={person.avatar} name={person.login} size={20} />
                {person.login}
              </li>
            ))}
          </ul>
        ) : (
          <Empty>{m.issue_sidebar_no_assignees()}</Empty>
        )}
      </Section>
      {error ? (
        <p role="alert" className="text-deleted-foreground">
          {mutationErrorText(error)}
        </p>
      ) : null}
    </aside>
  );
}

export function Section({ title, picker, children }: { title: string; picker?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 border-b border-border-subtle pb-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
        {picker}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-muted-foreground">{children}</p>;
}

/** Auswahl hinter einem Zahnrad; `onOpenChange` meldet das Öffnen, etwa um die Einträge erst dann zu laden */
export function Picker({
  label,
  onOpenChange,
  children,
}: {
  label: string;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Popover onOpenChange={onOpenChange}>
      <PopoverTrigger
        aria-label={label}
        title={label}
        className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground [&_svg]:size-4"
      >
        <Settings2 aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-1">
        <fieldset aria-label={label} className="m-0 flex max-h-72 min-w-0 flex-col overflow-y-auto border-0 p-0">
          {children}
        </fieldset>
      </PopoverContent>
    </Popover>
  );
}

export function Option({
  checked,
  disabled,
  onSelect,
  children,
}: {
  checked: boolean;
  disabled: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={checked}
      disabled={disabled}
      onClick={onSelect}
      className="flex items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-muted disabled:opacity-50"
    >
      <Check aria-hidden="true" className={cn("size-4 shrink-0", checked ? "opacity-100" : "opacity-0")} />
      <span className="min-w-0 truncate">{children}</span>
    </button>
  );
}
