"use client";

import type { FormEvent } from "react";
import type { ContractDocument } from "@/lib/platform/contracts/types";
import { Button, Card, Problem } from "../ui";
import { useSend } from "../use-send";
import { Pick } from "./parts";

export type Records = Record<"clients" | "models" | "jobs", { id: string; name: string }[]>;

/** Points a draft at another client, model or booking. It waits until the rest is saved, because it saves the contract itself. */
export function DraftAbout({ path, doc, revision, records, unsaved, onDone }: { path: string; doc: ContractDocument; revision: string; records: Records; unsaved: boolean; onDone: (doc: ContractDocument) => void }) {
  const { send, busy, problem } = useSend();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const saved = await send<ContractDocument>("PUT", `${path}/about`, { ...Object.fromEntries(new FormData(event.currentTarget)), revision });
    if (saved) onDone(saved);
  };
  const none = (name: string, list: Records["clients"]) => [{ id: "", name }, ...list];
  return (
    <Card title="Who and what it’s about">
      <form key={[doc.client?.id, doc.model?.id, doc.job?.id].join()} onSubmit={submit} className="grid gap-4">
        <Pick label="Booking" name="jobId" options={none("No booking", records.jobs)} defaultValue={doc.job?.id ?? ""} />
        <Pick label="Client" name="clientId" options={none("The booking’s client, or none", records.clients)} defaultValue={doc.client?.id ?? ""} />
        <Pick label="Model" name="modelId" options={none("No model", records.models)} defaultValue={doc.model?.id ?? ""} />
        <p className="text-soft">Blanks we filled in follow your choice. What you typed yourself and the signers stay as they are, so check them.</p>
        <Problem>{problem}</Problem>
        <div className="flex flex-wrap items-center gap-4"><Button type="submit" small look="quiet" disabled={busy || unsaved}>Change</Button>{unsaved && <p>Save the draft first.</p>}</div>
      </form>
    </Card>
  );
}
