"use client";

import type { FormEvent } from "react";
import type { Named, Note } from "@/lib/platform/castings/types";
import { Area, Button, Card, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { Choose } from "./parts";

type Props = { path: string; notes: (Note & { when: string; mine: boolean })[]; people: Named[]; canWrite: boolean };

export function Notes({ path, notes, people, canWrite }: Props) {
  const { send, busy, problem } = useSend();
  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (await send("POST", `${path}/notes`, Object.fromEntries(new FormData(form)))) form.reset();
  };
  return (
    <Card title="Notes">
      <p className="text-soft">Only your team sees these.</p>
      {canWrite && (
        <form onSubmit={add} className="mt-4 grid gap-4">
          <Area label="New note" name="body" rows={3} maxLength={2000} required />
          {people.length > 0 && <Choose label="About" name="person_id" choices={people} none="The whole casting" />}
          <Button type="submit" small look="red" disabled={busy} className="justify-self-start">Add note</Button>
        </form>
      )}
      <Problem className="mt-3 font-semibold text-error empty:hidden">{problem}</Problem>
      <ul className="mt-4 divide-y divide-line">
        {notes.map((note) => (
          <li key={note.id} className="py-3">
            <p className="whitespace-pre-line wrap-anywhere">{note.person_name && <b>{note.person_name}: </b>}{note.body}</p>
            <p className="flex flex-wrap items-center gap-x-3 text-[15px] text-soft">{note.author ?? "Someone who has left"}, {note.when}{note.mine && <TextButton disabled={busy} onClick={() => { if (confirm("Delete this note?")) void send("DELETE", `${path}/notes/${note.id}`); }}>Delete</TextButton>}</p>
          </li>
        ))}
        {!notes.length && <li className="text-soft">No notes yet.</li>}
      </ul>
    </Card>
  );
}
