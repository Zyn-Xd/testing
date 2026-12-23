"use client";

import { type FormEvent, useState } from "react";
import type { ModelAbout } from "@/lib/platform/models/about";
import { useRows } from "../bookings/use-rows";
import { Area, Button, Card, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

/** The biography and work history on a model's public page. */
export function AboutCard({ path, about, year }: { path: string; about: ModelAbout; year: number }) {
  const { send, busy, problem } = useSend();
  const { rows, changed, saved, add, remove, change } = useRows(about.credits.map((credit) => ({ ...credit, year: String(credit.year) })));
  const [typed, setTyped] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const words = Object.fromEntries(["bio_en", "bio_fr", "instagram"].map((name) => [name, new FormData(event.currentTarget).get(name)]));
    if (!(await send("PUT", `${path}/about`, { ...words, credits: rows.map(({ year, title, client }) => ({ year: Number(year), title, client })) }))) return;
    saved();
    setTyped(false);
  };
  return (
    <Card title="Biography and work">
      <p className="mb-4 text-soft">For their page on your website. Visitors only see it if you give them that page under Website, Models.</p>
      <form onSubmit={submit} onChange={() => setTyped(true)} className="grid gap-4">
        <Area label="Biography" name="bio_en" rows={4} maxLength={1500} defaultValue={about.bio_en} />
        <Area label="Biography in French (optional)" name="bio_fr" rows={3} maxLength={1500} defaultValue={about.bio_fr} />
        <Input label="Instagram name (optional)" name="instagram" maxLength={31} autoCapitalize="none" defaultValue={about.instagram} className="max-w-[320px]" />
        {rows.map((row, i) => (
          <fieldset key={row.key} className="grid items-end gap-3 rounded-[10px] bg-card p-4 sm:grid-cols-[100px_1fr_1fr_auto]">
            <legend className="sr-only">Piece of work {i + 1}</legend>
            <Input label="Year" type="number" min={1950} max={year + 1} required value={row.year} onChange={(e) => change(row.key, { year: e.target.value })} />
            <Input label="What it was" required maxLength={150} value={row.title} onChange={(e) => change(row.key, { title: e.target.value })} />
            <Input label="Client (optional)" maxLength={100} value={row.client} onChange={(e) => change(row.key, { client: e.target.value })} />
            <TextButton aria-label={`Remove ${row.title || `piece of work ${i + 1}`}`} onClick={() => remove(row.key)}>Remove</TextButton>
          </fieldset>
        ))}
        <Problem>{problem}</Problem>
        <div className="flex flex-wrap gap-2.5">
          <Button small look="quiet" onClick={() => add({ year: String(year), title: "", client: "" })}>Add a piece of work</Button>
          {(changed || typed) && <Button type="submit" small look="red" disabled={busy}>Save</Button>}
        </div>
      </form>
    </Card>
  );
}
