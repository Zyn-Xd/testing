"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { type Client, clientTypes, typeKeys } from "@/lib/platform/clients/types";
import { Area, Button, ButtonLink, Input, Problem } from "../ui";
import { useSend } from "../use-send";
import { useUnsaved } from "../use-unsaved";
import { typed } from "./form";
import { Pick } from "./parts";

/** Adds a client, or changes one. `seen` marks how it looked when the page opened. */
export function ClientForm({ org, client, seen, tags = [], tagsInUse }: { org: string; client?: Client; seen?: string; tags?: string[]; tagsInUse: string[] }) {
  const { send, busy, problem } = useSend();
  const unsaved = useUnsaved();
  const router = useRouter();
  const list = `/studio/${org}/clients`;
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    const values = typed(event);
    const saved = client ? await send("PUT", `${org}/clients/${client.id}`, { ...values, seen }) : await send<{ id: string }>("POST", `${org}/clients`, values, false);
    if (!saved) return;
    unsaved.clear();
    router.push(`${list}/${client?.id ?? ("id" in saved ? saved.id : "")}`);
  };
  return (
    <form onSubmit={submit} onInput={unsaved.touch} className="grid max-w-[760px] gap-5 sm:grid-cols-2">
      <Input label="Name" name="name" defaultValue={client?.name} maxLength={120} required autoComplete="off" />
      <Pick label="Type" name="type" defaultValue={client?.type ?? "brand"} options={typeKeys.map((key) => [key, clientTypes[key]])} />
      <Input label="Email" name="email" type="email" defaultValue={client?.email} maxLength={200} autoComplete="off" />
      <Input label="Phone" name="phone" type="tel" defaultValue={client?.phone} maxLength={40} autoComplete="off" />
      <Input label="Website" name="website" inputMode="url" autoCapitalize="none" spellCheck={false} defaultValue={client?.website} maxLength={300} autoComplete="off" />
      <Input label="Where they came from" name="source" defaultValue={client?.source} maxLength={200} />
      <div className="sm:col-span-2">
        <Input label="Tags, with commas between them" name="tags" defaultValue={tags.join(", ")} maxLength={900} aria-describedby={tagsInUse.length ? "tags-in-use" : undefined} />
        {tagsInUse.length > 0 && <p id="tags-in-use" className="mt-1.5 text-[15px] text-soft">Already used: {tagsInUse.slice(0, 20).join(", ")}</p>}
      </div>
      <Area label="Notes" name="notes" rows={5} defaultValue={client?.notes} maxLength={4000} className="sm:col-span-2" />
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" look="red" disabled={busy}>{client ? "Save" : "Add client"}</Button>
        <ButtonLink look="quiet" href={client ? `${list}/${client.id}` : list}>Cancel</ButtonLink>
        <Problem>{problem}</Problem>
      </div>
    </form>
  );
}
