import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useId, useState } from "react";
import { userSearchQuery } from "~/queries/index.ts";
import { TextField } from "../ui/field.tsx";

/** Wartezeit nach dem Tippen, bevor Verzweigt Vorschläge holt */
const SEARCH_DELAY_MS = 250;

/**
 * Benutzername mit Vorschlägen aus GET /users/search, als natives <datalist>: Tastatur und Screenreader bedienen es
 * wie jedes Eingabefeld, und ein Name, den die Suche nicht findet, lässt sich trotzdem eintippen.
 */
export function UserField({
  label,
  hint,
  value,
  onChange,
  className,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  const listId = `${useId()}-users`;
  const [query, setQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQuery(value.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [value]);
  const { data: users = [] } = useQuery({ ...userSearchQuery(query), placeholderData: keepPreviousData });
  return (
    <>
      <TextField
        label={label}
        hint={hint}
        className={className}
        value={value}
        list={listId}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={100}
        onChange={(event) => onChange(event.target.value)}
      />
      <datalist id={listId}>
        {users.map((user) => (
          <option key={user.login} value={user.login}>
            {user.fullName || user.login}
          </option>
        ))}
      </datalist>
    </>
  );
}
