"use client";

import { type FormEvent, useRef, useState } from "react";
import type { Casting, Named, Role } from "@/lib/platform/castings/types";
import { Area, Button, ButtonLink, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { useUnsaved } from "../use-unsaved";
import { Choose } from "./parts";

type RoleDraft = { key: number; id?: string; name: string; wanted: string; needs: string };

export function CastingForm({ handle, clients, casting, roles = [] }: { handle: string; clients: Named[]; casting?: Casting; roles?: Role[] }) {
  const { send, busy, problem } = useSend();
  const unsaved = useUnsaved();
  const nextKey = useRef(roles.length + 1);
  const [list, setList] = useState<RoleDraft[]>(() => (casting ? roles.map((role, key) => ({ ...role, key, wanted: String(role.wanted) })) : [{ key: 0, name: "", wanted: "1", needs: "" }]));
  const edit = (key: number, part: Partial<RoleDraft>) => setList((all) => all.map((role) => (role.key === key ? { ...role, ...part } : role)));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const body = { ...fields, roles: list.map(({ id, name, wanted, needs }) => ({ id, name, wanted: Number(wanted), needs })) };
    const answer = await send<{ id?: string }>(casting ? "PUT" : "POST", `${handle}/castings${casting ? `/${casting.id}` : ""}`, body, false);
    if (!answer) return;
    unsaved.clear();
    location.assign(`/studio/${handle}/castings/${casting?.id ?? answer.id}`);
  };
  return (
    <form onSubmit={submit} onInput={unsaved.touch} className="grid max-w-[820px] gap-5">
      <Input label="Title" name="title" defaultValue={casting?.title} maxLength={120} required />
      <Choose label="Client" name="client_id" choices={clients} none="No client yet" defaultValue={casting?.client_id ?? ""} />
      <Area label="Description" name="brief" defaultValue={casting?.brief} rows={6} maxLength={5000} />
      <Input label="Location" name="location" defaultValue={casting?.location} maxLength={200} />
      <div className="grid gap-5 sm:grid-cols-3">
        <Input label="First shoot day" name="shoot_from" type="date" defaultValue={casting?.shoot_from ?? ""} />
        <Input label="Last shoot day" name="shoot_to" type="date" defaultValue={casting?.shoot_to ?? ""} />
        <Input label="Deadline" name="deadline" type="date" defaultValue={casting?.deadline ?? ""} />
      </div>
      <h2 className="mt-3 text-3xl">Roles</h2>
      {!list.length && <p className="text-soft">Add at least one role before you open the casting.</p>}
      {list.map((role, i) => (
        <fieldset key={role.key} className="grid gap-4 rounded-[28px] border-2 border-line p-5">
          <legend className="px-2 font-semibold">Role {i + 1}</legend>
          <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
            <Input label="Name" value={role.name} onChange={(e) => edit(role.key, { name: e.target.value })} maxLength={120} required />
            <Input label="How many" type="number" min={1} max={100} value={role.wanted} onChange={(e) => edit(role.key, { wanted: e.target.value })} required />
          </div>
          <Area label="What they need" value={role.needs} onChange={(e) => edit(role.key, { needs: e.target.value })} rows={2} maxLength={1000} />
          <TextButton className="justify-self-start" onClick={() => { if ((!role.name && !role.needs) || confirm(`Remove ${role.name || "this role"}? It goes when you save.`)) setList((all) => all.filter((r) => r.key !== role.key)); }}>Remove role</TextButton>
        </fieldset>
      ))}
      <Button look="quiet" small className="justify-self-start" disabled={list.length >= 20} onClick={() => setList((all) => [...all, { key: nextKey.current++, name: "", wanted: "1", needs: "" }])}>Add a role</Button>
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap gap-2.5">
        <Button type="submit" look="red" disabled={busy}>{casting ? "Save changes" : "Save as draft"}</Button>
        <ButtonLink look="quiet" href={`/studio/${handle}/castings${casting ? `/${casting.id}` : ""}`}>Cancel</ButtonLink>
      </div>
    </form>
  );
}
