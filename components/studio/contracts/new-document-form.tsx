"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { Button, Input, Problem } from "@/components/studio/ui";
import { useSend } from "@/components/studio/use-send";
import { Pick } from "./parts";

type Choice = { id: string; name: string };
const none = (name: string): Choice => ({ id: "", name });

export function NewDocumentForm({ handle, templates, clients, models, jobs, chosen }: { handle: string; templates: Choice[]; clients: Choice[]; models: Choice[]; jobs: Choice[]; chosen: Record<"template" | "client" | "model" | "job", string> }) {
  const router = useRouter();
  const { send, busy, problem } = useSend();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const made = await send<{ id: string }>("POST", `${handle}/contracts/documents`, Object.fromEntries(new FormData(event.currentTarget)), false);
    if (made) router.push(`/studio/${handle}/contracts/${made.id}`);
  };
  return (
    <form onSubmit={submit} className="grid max-w-[640px] gap-4">
      <Pick label="Template" name="templateId" options={templates} defaultValue={chosen.template} required />
      <Pick label="Booking" name="jobId" options={[none("No booking"), ...jobs]} defaultValue={chosen.job} />
      <Pick label="Client" name="clientId" options={[none("The booking’s client, or none"), ...clients]} defaultValue={chosen.client} />
      <Pick label="Model" name="modelId" options={[none("No model"), ...models]} defaultValue={chosen.model} />
      <Input label="Title (left empty, we’ll name it for you)" name="title" maxLength={160} />
      <Input label="When the contract ends, if it does" name="endsOn" type="date" />
      <Problem>{problem}</Problem>
      <Button type="submit" look="red" disabled={busy} className="justify-self-start">Make a draft</Button>
    </form>
  );
}
