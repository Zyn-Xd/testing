"use client";

import { type FormEvent, useState } from "react";
import { shrink } from "@/components/admin/shrink";
import { type Block, type Kind, kindNames, kinds } from "@/lib/platform/training/rules";
import { Pick } from "../pick";
import { Area, Button, Input, Problem } from "../ui";
import { useSend } from "../use-send";

const hints: Partial<Record<Kind, string>> = { list: "One item on each line", checklist: "One item on each line. The model can tick them off." };

/** What to fill in for one kind of block. */
function Fields({ kind, block }: { kind: Kind; block?: Block }) {
  if (kind === "heading") return <Input label="Heading" name="body" required maxLength={150} defaultValue={block?.body} />;
  if (kind === "link") return (
    <>
      <Input label="Name of the link" name="body" required maxLength={150} defaultValue={block?.body} />
      <Input label="Address" name="url" required maxLength={1000} inputMode="url" placeholder="https://" defaultValue={block?.url} />
      <p className="text-soft">It opens in a new tab. We can’t check what’s on it, so look at it first.</p>
    </>
  );
  if (kind === "picture") return (
    <>
      {!block && <Input label="Picture" name="picture" type="file" accept="image/*" required />}
      <Input label="What the picture shows" name="body" required maxLength={300} defaultValue={block?.body} />
      <p className="text-soft">It’s written under the picture, and read out to people who can’t see it.</p>
    </>
  );
  return (
    <>
      <Area label={kindNames[kind]} name="body" required rows={kind === "tip" ? 3 : 7} maxLength={5000} defaultValue={block?.body} />
      {hints[kind] && <p className="text-soft">{hints[kind]}</p>}
    </>
  );
}

/** Adds something to the end of a lesson. */
export function AddBlock({ path }: { path: string }) {
  const { send, busy, problem, setProblem } = useSend();
  const [kind, setKind] = useState<Kind>("words");
  const [round, setRound] = useState(0);
  const [said, setSaid] = useState("");
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaid("");
    const given = new FormData(event.currentTarget);
    let body: FormData | Record<string, unknown> = { ...Object.fromEntries(given), kind };
    const file = given.get("picture");
    if (kind === "picture") {
      if (!(file instanceof File) || !file.size) return setProblem("Choose a picture first.");
      const form = new FormData();
      form.set("body", String(given.get("body") ?? ""));
      try {
        form.set("picture", await shrink(file, 1400, 0.72));
      } catch (error) {
        return setProblem(error instanceof Error ? error.message : "That picture couldn’t be read.");
      }
      body = form;
    }
    if (!(await send("POST", path, body))) return;
    setSaid("Added at the end.");
    setRound(round + 1);
  };
  return (
    <form key={round} onSubmit={submit} onInput={() => setSaid("")} className="grid gap-4">
      <Pick label="What to add" value={kind} onChange={(event) => setKind(event.target.value as Kind)} options={kinds.map((one) => ({ value: one, name: kindNames[one] }))} className="max-w-[260px]" />
      <div key={kind} className="grid gap-4"><Fields kind={kind} /></div>
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-3"><Button type="submit" small disabled={busy}>Add</Button><span role="status">{said}</span></div>
    </form>
  );
}

export function EditBlock({ path, block }: { path: string; block: Block }) {
  const { send, busy, problem } = useSend();
  const [saved, setSaved] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaved(Boolean(await send("PUT", path, Object.fromEntries(new FormData(event.currentTarget)))));
  };
  return (
    <form onSubmit={submit} onInput={() => setSaved(false)} className="grid gap-4">
      <Fields kind={block.kind} block={block} />
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-3"><Button type="submit" small disabled={busy}>Save</Button><span role="status">{saved && "Saved."}</span></div>
    </form>
  );
}
