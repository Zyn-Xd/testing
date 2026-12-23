"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import type { SavedSearch } from "@/lib/platform/models/searches";
import { Button, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { AskButton } from "./ask-button";

/** Saved searches of the roster, and a way to keep the one on screen. `now` is that search, or empty. */
export function Searches({ handle, searches, now, canWrite }: { handle: string; searches: SavedSearch[]; now: string; canWrite: boolean }) {
  const { send, busy, problem } = useSend();
  const [naming, setNaming] = useState(false);
  const open = searches.find((search) => search.query === now);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (await send("POST", `${handle}/models/searches`, { name: new FormData(event.currentTarget).get("name"), query: now })) setNaming(false);
  };
  const canSave = canWrite && now && !open;
  if (!searches.length && !canSave) return null;
  return (
    <div className="mb-6 grid gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {searches.length > 0 && <span className="text-soft">Saved searches</span>}
        {searches.map(({ id, name, query }) => <Link key={id} href={`/studio/${handle}/models?${query}`} aria-current={query === now ? "page" : undefined} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 wrap-anywhere aria-[current]:no-underline">{name}</Link>)}
        {canWrite && open && <AskButton question={`Delete the saved search “${open.name}”? No models are changed.`} yes="Delete" label={`Delete the saved search ${open.name}`} disabled={busy} onYes={() => void send("DELETE", `${handle}/models/searches/${open.id}`)}>Delete this search</AskButton>}
        {canSave && !naming && <TextButton onClick={() => setNaming(true)}>Save this search</TextButton>}
      </div>
      {canSave && naming && (
        <form onSubmit={save} className="flex flex-wrap items-end gap-3">
          <Input label="Name for this search" name="name" maxLength={60} required autoFocus />
          <Button type="submit" small disabled={busy}>Save</Button>
          <Button small look="quiet" onClick={() => setNaming(false)}>Cancel</Button>
        </form>
      )}
      <Problem>{problem}</Problem>
    </div>
  );
}
