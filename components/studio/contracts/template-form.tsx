"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useState } from "react";
import { Area, Button, Card, Input, Problem, TextButton } from "@/components/studio/ui";
import { useSend } from "@/components/studio/use-send";
import { useUnsaved } from "@/components/studio/use-unsaved";
import { MOST_TEXT, type Template } from "@/lib/platform/contracts/types";
import { ContractText } from "./contract-text";
import { FormatHelp } from "./format-help";
import { Tick } from "./parts";

/** Writes a new template, or the next version of one. `start` is an older version being brought back, `from` another template to begin with. */
export function TemplateForm({ handle, template, from, start, canFees }: { handle: string; template?: Template; from?: { name: string; body: string; fees: boolean }; start?: { version: number; body: string }; canFees: boolean }) {
  const router = useRouter();
  const { send, busy, problem } = useSend();
  const unsaved = useUnsaved();
  const [name, setName] = useState((template ?? from)?.name ?? "");
  const [body, setBody] = useState((start ?? template ?? from)?.body ?? "");
  const [note, setNote] = useState(start ? `Back to version ${start.version}` : "");
  const [fees, setFees] = useState((template ?? from)?.fees ?? false);
  const [said, setSaid] = useState("");
  const shown = useDeferredValue(body);
  const home = `/studio/${handle}/contracts/templates`;

  const save = async () => {
    setSaid("");
    if (!template) {
      const made = await send<{ id: string }>("POST", `${handle}/contracts/templates`, { name, body, fees }, false);
      if (!made) return;
      unsaved.clear();
      router.push(`${home}/${made.id}`);
      return;
    }
    const saved = await send<{ version: number }>("PUT", `${handle}/contracts/templates/${template.id}`, { name, body, fees, note, version: template.version });
    if (!saved) return;
    unsaved.clear();
    setNote("");
    setSaid(`Saved as version ${saved.version}.`);
    if (start) router.replace(`${home}/${template.id}`);
  };

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <form onSubmit={(event) => { event.preventDefault(); void save(); }} onInput={unsaved.touch} className="grid gap-4">
        <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required />
        <Area label="Text" value={body} onChange={(e) => setBody(e.target.value)} rows={22} maxLength={MOST_TEXT} required className="[&_textarea]:font-mono [&_textarea]:text-[15px]" />
        <FormatHelp />
        {canFees && <Tick checked={fees} onChange={(e) => setFees(e.target.checked)}>This template contains fees. Only owners and managers will see it and the contracts made from it.</Tick>}
        {template && <Input label="What changed (if you like)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />}
        <Problem>{problem}</Problem>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" look="red" disabled={busy}>{template ? "Save as a new version" : "Save template"}</Button>
          <p role="status">{said}</p>
        </div>
      </form>
      <Card title="How it looks">{shown.trim() ? <ContractText text={shown} /> : <p className="text-soft">The text appears here as you type.</p>}</Card>
    </div>
  );
}

export function StarterButton({ handle, starter, name }: { handle: string; starter: string; name: string }) {
  const router = useRouter();
  const { send, busy, problem } = useSend();
  const add = async () => {
    const made = await send<{ id: string }>("POST", `${handle}/contracts/templates`, { starter }, false);
    if (made) router.push(`/studio/${handle}/contracts/templates/${made.id}`);
  };
  return <div><Button small look="quiet" disabled={busy} onClick={add} aria-label={`Start with ${name}`}>Start with this</Button><Problem>{problem}</Problem></div>;
}

export function ArchiveButton({ handle, id, archived }: { handle: string; id: string; archived: boolean }) {
  const { send, busy, problem } = useSend();
  return (
    <div>
      <TextButton disabled={busy} onClick={() => { if (archived || confirm("Put this template away? Contracts made from it stay as they are, and you can bring it back.")) void send("POST", `${handle}/contracts/templates/${id}/archive`, { archived: !archived }); }}>{archived ? "Bring back" : "Put away"}</TextButton>
      <Problem>{problem}</Problem>
    </div>
  );
}
