"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { layouts } from "@/lib/platform/site/start";
import { templates } from "@/lib/platform/site/templates";
import { Badge, Button, ButtonLink, Card, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { Pick } from "./fields";
import { RowList } from "./row-list";

export function StartSite({ handle }: { handle: string }) {
  const { send, busy, problem } = useSend();
  return (
    <Card title="Start your website">
      <form className="grid justify-items-start gap-5" onSubmit={(event) => { event.preventDefault(); void send("POST", `${handle}/site`, Object.fromEntries(new FormData(event.currentTarget))); }}>
        <p>Choose what to begin with. You can add, move and remove everything later, and nobody else sees it until you publish.</p>
        <fieldset className="grid w-full gap-3 sm:grid-cols-2">
          <legend className="sr-only">What to begin with</legend>
          {layouts.map((layout, i) => (
            <label key={layout.id} className="flex gap-3 rounded-[10px] border border-line p-4 transition-colors has-checked:border-ink has-checked:bg-card">
              <input type="radio" name="layout" value={layout.id} defaultChecked={i === 0} className="mt-1 size-5 flex-none accent-ink" />
              <span><b className="text-lg font-semibold">{layout.name}</b><span className="block text-soft">{layout.words}</span></span>
            </label>
          ))}
        </fieldset>
        <Problem>{problem}</Problem>
        <Button type="submit" look="red" disabled={busy}>Start the draft</Button>
      </form>
    </Card>
  );
}

type Status = { handle: string; address: string; revision: number; live: boolean; changed: boolean; problems: Note[]; advice: Note[] };
type Note = { page: string; text: string };
const Notes = ({ handle, notes }: { handle: string; notes: Note[] }) => <ul className="grid list-disc gap-1 pl-5">{notes.map((p, i) => <li key={i} className="break-words"><Link href={`/studio/${handle}/site/pages/${p.page}`} className="underline underline-offset-4">{p.text}</Link></li>)}</ul>;
export function PublishPanel({ handle, address, revision, live, changed, problems, advice }: Status) {
  const { send, busy, problem } = useSend();
  const offline = () => confirm("Take the website offline? Visitors will see that the page isn’t here. Your draft and versions are kept.") && send("DELETE", `${handle}/site/publish`);
  return (
    <Card>
      <div className="grid gap-4">
        <p className="flex flex-wrap items-center gap-3">
          <Badge tone={live ? "good" : "plain"}>{live ? "Online" : "Not published"}</Badge>
          {live && changed && <Badge tone="warn">The draft has changes visitors can’t see yet</Badge>}
        </p>
        <p>{live ? <>Visitors can open it at <a href={`/m/${handle}`} className="font-semibold break-words underline underline-offset-4">{address}</a></> : <>When you publish, it opens at <b className="break-words">{address}</b></>}</p>
        {problems.length > 0 && (
          <div className="rounded-[20px] bg-card p-5">
            <h2 className="mb-3 text-[26px]">Finish these before publishing</h2>
            <Notes handle={handle} notes={problems} />
          </div>
        )}
        {advice.length > 0 && (
          <details>
            <summary className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{advice.length === 1 ? "One thing would make it better" : `${advice.length} things would make it better`}</summary>
            <div className="pt-2"><Notes handle={handle} notes={advice} /><p className="mt-3 text-soft">You can publish without these. Photos are described in the Photos tab.</p></div>
          </details>
        )}
        <Problem>{problem}</Problem>
        <div className="flex flex-wrap items-center gap-3">
          <Button look="red" disabled={busy || problems.length > 0 || !changed} onClick={() => send("POST", `${handle}/site/publish`, { revision })}>{live ? "Publish changes" : "Publish"}</Button>
          <ButtonLink look="quiet" href={`/m/${handle}?draft=1`} target="_blank">Preview the draft<span className="sr-only"> in a new tab</span></ButtonLink>
          {live && <TextButton disabled={busy} onClick={offline}>Take offline</TextButton>}
        </div>
      </div>
    </Card>
  );
}

type Row = { id: string; name: string; path: string; inMenu: boolean; noindex: boolean };
export function PageList({ handle, pages }: { handle: string; pages: Row[] }) {
  const { send, busy, problem } = useSend();
  // The new order shows at once, until fresh pages arrive from the server.
  const [moved, setMoved] = useState<{ from: Row[]; rows: Row[] } | null>(null);
  const reorder = async (rows: Row[]) => {
    setMoved({ from: pages, rows });
    if (!(await send("PUT", `${handle}/site/order`, { pages: rows.map((r) => r.id) }))) setMoved(null);
  };
  return (
    <Card title="Pages and menu order">
      <div className="grid gap-4">
        <RowList rows={moved?.from === pages ? moved.rows : pages} keyOf={(p) => p.id} name={(p) => p.name} empty="No pages." busy={busy} onChange={reorder}>
          {(page) => <p className="flex flex-wrap items-center gap-x-4"><Link href={`/studio/${handle}/site/pages/${page.id}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Edit<span className="sr-only"> {page.name}</span></Link><span className="break-all text-soft">{page.path}</span>{!page.inMenu && <Badge>Not in the menu</Badge>}{page.noindex && <Badge>Not for search engines</Badge>}</p>}
        </RowList>
        <Problem>{problem}</Problem>
      </div>
    </Card>
  );
}

const ready = templates.filter((one) => one.kind !== "home");
const kinds = [["", "Blank page"], ...ready.map(({ id, name }) => [id, name] as const)] as [string, string][];
const toSlug = (name: string) => name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60).replace(/-$/, "");
export function AddPage({ handle }: { handle: string }) {
  const { send, busy, problem } = useSend();
  const [kind, setKind] = useState("");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState<string | null>(null);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const answer = await send<{ id: string }>("POST", `${handle}/site/pages`, { ...(kind ? { template: kind } : { kind: "custom" }), name: { en: name }, slug: slug ?? toSlug(name) }, false);
    if (answer) location.assign(`/studio/${handle}/site/pages/${answer.id}`);
  };
  return (
    <Card title="Add a page">
      <form onSubmit={submit} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Pick label="Starts as" value={kind} options={kinds} onChange={(next) => { setKind(next); if (!name || kinds.some(([, one]) => one === name)) setName(next ? (kinds.find(([id]) => id === next)?.[1] ?? "") : ""); }} />
          <Input label="Name in the menu" value={name} maxLength={40} required onChange={(e) => setName(e.target.value)} />
          <Input label="Last part of the address" value={slug ?? toSlug(name)} maxLength={60} required autoCapitalize="none" spellCheck={false} onChange={(e) => setSlug(e.target.value.toLowerCase())} />
        </div>
        <p className="text-soft">{kind ? `${ready.find((one) => one.id === kind)?.words} Words to replace are in square brackets.` : "One empty text section to start from."}</p>
        <Problem>{problem}</Problem>
        <Button type="submit" look="quiet" disabled={busy} className="justify-self-start">Add page</Button>
      </form>
    </Card>
  );
}
