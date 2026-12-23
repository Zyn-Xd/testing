"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useState } from "react";
import { Area, Button, Card, Input, Problem, TextButton } from "@/components/studio/ui";
import { useSend } from "@/components/studio/use-send";
import { blankLabel, blanksIn, emptyBlanks, isFeeBlank, mentionsMoney } from "@/lib/platform/contracts/format";
import { type ContractDocument, MOST_SIGNERS, MOST_TEXT, type SignerLink } from "@/lib/platform/contracts/types";
import { ContractText } from "./contract-text";
import { DraftAbout, type Records } from "./draft-about";
import { FormatHelp } from "./format-help";
import { Tick } from "./parts";
import { SignerLinks } from "./signer-links";

type Person = { key: number; name: string; email: string; part: string };
type Draft = { title: string; body: string; values: Record<string, string>; fees: boolean; inOrder: boolean; endsOn: string; signers: Person[] };
let nextKey = 0;
const toDraft = (doc: ContractDocument): Draft => ({ title: doc.title, body: doc.body, values: doc.values, fees: doc.fees, inOrder: doc.inOrder, endsOn: doc.endsOn ?? "", signers: doc.signers.map(({ name, email, part }) => ({ key: nextKey++, name, email, part })) });

export function DraftForm({ handle, doc, canFees, today, signBy: firstSignBy, records }: { handle: string; doc: ContractDocument; records: Records; canFees: boolean; today: string; signBy: string }) {
  const router = useRouter();
  const { send, busy, problem } = useSend();
  const [draft, setDraft] = useState(() => toDraft(doc));
  const [revision, setRevision] = useState(doc.revision);
  const [changed, setChanged] = useState(false);
  const [signBy, setSignBy] = useState(firstSignBy);
  const [said, setSaid] = useState("");
  const [links, setLinks] = useState<SignerLink[] | null>(null);
  const shown = useDeferredValue(draft);
  const path = `${handle}/contracts/documents/${doc.id}`;
  const change = (part: Partial<Draft>) => { setDraft((old) => ({ ...old, ...part })); setChanged(true); setSaid(""); };
  const changePerson = (key: number, part: Partial<Person>) => change({ signers: draft.signers.map((p) => (p.key === key ? { ...p, ...part } : p)) });

  useEffect(() => {
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [changed]);

  const show = (saved: ContractDocument) => {
    setDraft(toDraft(saved));
    setRevision(saved.revision);
    setChanged(false);
    setSaid("Saved.");
  };
  /** Saves, and gives back the contract as it now is: the server fills blanks it knows. */
  const save = async () => {
    const { signers, ...rest } = draft;
    const values = Object.fromEntries(blanksIn(draft.body).filter((name) => canFees || !isFeeBlank(name)).map((name) => [name, draft.values[name] ?? ""]));
    const saved = await send<ContractDocument>("PUT", path, { ...rest, values, signers: signers.map(({ name, email, part }) => ({ name, email, part })), revision }, false);
    if (saved) show(saved);
    return saved;
  };
  const sendIt = async () => {
    const saved = changed ? await save() : { revision };
    if (!saved) return;
    if (!confirm(`Send “${draft.title}” to be signed? The text can’t be changed after this.${doc.template?.starter ? " It began as one of our starting texts, so make sure a lawyer has checked it." : ""}`)) return;
    const answer = await send<{ links: SignerLink[] }>("POST", `${path}/send`, { signBy, revision: saved.revision }, false);
    if (answer) setLinks(answer.links);
  };

  if (links) return <Card title="Ready to sign"><SignerLinks links={links} /><Button look="red" className="mt-5" onClick={() => router.refresh()}>I’ve copied {links.length === 1 ? "it" : "them"}</Button></Card>;

  const blanks = blanksIn(draft.body);
  const empty = emptyBlanks(draft.body, draft.values);
  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <div className="grid gap-5">
      <DraftAbout path={path} doc={doc} revision={revision} records={records} unsaved={changed} onDone={show} />
      <form onSubmit={(event) => { event.preventDefault(); void save(); }} className="grid gap-5">
        <Card title="Blanks">
          {blanks.length === 0 ? <p>This text has no blanks.</p> : (
            <>
              <p role="status" className="mb-4">{empty.length ? `Still empty: ${empty.map(blankLabel).join(", ")}.` : "Every blank is filled in."}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                {blanks.map((name) => {
                  const locked = isFeeBlank(name) && !canFees;
                  return <Input key={name} label={locked ? `${blankLabel(name)} (an owner or manager fills this in)` : blankLabel(name)} value={draft.values[name] ?? ""} disabled={locked} maxLength={500} onChange={(e) => change({ values: { ...draft.values, [name]: e.target.value } })} />;
                })}
              </div>
            </>
          )}
        </Card>
        <Card title="Text">
          <div className="grid gap-4">
            <Input label="Title" value={draft.title} maxLength={160} required onChange={(e) => change({ title: e.target.value })} />
            <Area label="Text" value={draft.body} rows={18} maxLength={MOST_TEXT} required className="[&_textarea]:font-mono [&_textarea]:text-[15px]" onChange={(e) => change({ body: e.target.value })} />
            <FormatHelp />
            <Input label="When the contract ends, if it does" type="date" value={draft.endsOn} onChange={(e) => change({ endsOn: e.target.value })} />
            {canFees && <Tick checked={draft.fees} onChange={(e) => change({ fees: e.target.checked })}>This contract contains fees. Only owners and managers can see it here. Everyone who signs it can.</Tick>}
            {!draft.fees && mentionsMoney(draft.body) && <p className="font-semibold">{canFees ? "The text seems to give an amount of money. Tick the box above if it’s a fee." : "The text seems to give an amount of money. If it’s a fee, ask an owner or manager to mark this contract as containing fees."}</p>}
          </div>
        </Card>
        <Card title="Who signs">
          {draft.signers.length === 0 && <p className="mb-4">Nobody yet. Add each person who has to sign.</p>}
          <ol className="grid gap-5">
            {draft.signers.map((person, i) => (
              <li key={person.key} className="grid gap-3 border-b-2 border-line pb-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input label={`Name of signer ${i + 1}`} value={person.name} maxLength={120} required onChange={(e) => changePerson(person.key, { name: e.target.value })} />
                  <Input label="Signs as" value={person.part} maxLength={60} placeholder="Model, client, agency…" onChange={(e) => changePerson(person.key, { part: e.target.value })} />
                </div>
                <Input label="Email, for your own notes" type="email" value={person.email} maxLength={200} onChange={(e) => changePerson(person.key, { email: e.target.value })} />
                <div className="flex flex-wrap gap-2">
                  {i > 0 && <TextButton aria-label={`Move signer ${i + 1} up`} onClick={() => { const signers = [...draft.signers]; [signers[i - 1], signers[i]] = [signers[i], signers[i - 1]]; change({ signers }); }}>Move up</TextButton>}
                  <TextButton aria-label={`Remove signer ${i + 1}`} onClick={() => change({ signers: draft.signers.filter((p) => p.key !== person.key) })}>Remove</TextButton>
                </div>
              </li>
            ))}
          </ol>
          {draft.signers.length < MOST_SIGNERS && <Button small look="quiet" className="mt-4" onClick={() => change({ signers: [...draft.signers, { key: nextKey++, name: "", email: "", part: "" }] })}>Add a signer</Button>}
          {draft.signers.length > 1 && <Tick checked={draft.inOrder} onChange={(e) => change({ inOrder: e.target.checked })}>They sign one after another, in this order</Tick>}
        </Card>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={busy || !changed}>Save draft</Button>
          <p role="status">{said || (changed ? "You have changes that aren’t saved." : "")}</p>
        </div>
        <Card title="Send it">
          <div className="grid gap-4">
            <p>This freezes the text and makes a private link for each signer.</p>
            <Input label="Last day to sign" type="date" min={today} value={signBy} onChange={(e) => setSignBy(e.target.value)} />
            <Problem>{problem}</Problem>
            <Button look="red" disabled={busy} className="justify-self-start" onClick={sendIt}>Freeze and make links</Button>
          </div>
        </Card>
        <DeleteDraft handle={handle} id={doc.id} onDone={() => setChanged(false)} />
      </form>
      </div>
      <Card title="How it looks" className="lg:sticky lg:top-4 lg:max-h-[calc(100svh-32px)] lg:overflow-y-auto"><h3 className="mb-4">{shown.title}</h3><ContractText text={shown.body} values={shown.values} /></Card>
    </div>
  );
}

function DeleteDraft({ handle, id, onDone }: { handle: string; id: string; onDone: () => void }) {
  const router = useRouter();
  const { send, busy, problem } = useSend();
  const remove = async () => {
    if (!confirm("Delete this draft? You can’t get it back.")) return;
    if (!(await send("DELETE", `${handle}/contracts/documents/${id}`, undefined, false))) return;
    onDone();
    router.push(`/studio/${handle}/contracts`);
  };
  return <div><TextButton disabled={busy} onClick={remove}>Delete draft</TextButton><Problem>{problem}</Problem></div>;
}
