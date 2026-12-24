"use client";

import { type ChangeEvent, useState } from "react";
import type { Preview } from "@/lib/platform/clients/table";
import { Pick } from "./pick";
import { Badge, Button, ButtonLink, Problem, Table } from "./ui";
import { useSend } from "./use-send";

/** Excel on Windows often saves in an older format than UTF-8. */
function decode(bytes: ArrayBuffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}
type Props = { org: string; part: "clients" | "models" | "bookings"; noun: string; /** The heading of the last column of the preview, usually their email. */ also?: string; /** The heading of the column beside the name. */ detail: string };

/** Chooses a spreadsheet, shows what is in it, and adds it once someone agrees. */
export function ImportForm({ org, part, noun, detail, also = "Email" }: Props) {
  const count = (n: number) => `${n} ${noun}${n === 1 ? "" : "s"}`;
  const { send, busy, problem, setProblem } = useSend();
  const [file, setFile] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [matching, setMatching] = useState(false);
  const [likely, setLikely] = useState(false);
  const [result, setResult] = useState<{ added: number; left: number } | null>(null);
  const path = `${org}/${part}/import`;

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0];
    setPreview(null);
    setResult(null);
    setProblem("");
    if (!chosen) return;
    if (chosen.size > 1_000_000) return setProblem("The file is too big. Split it and import the parts one at a time.");
    const text = decode(await chosen.arrayBuffer());
    setFile(text);
    const first = await send<Preview>("POST", path, { file: text, columns: [] }, false);
    // Opened when something in the file wasn't recognised, and then left as it is while someone matches the columns.
    setMatching(Boolean(first && (first.missing || first.ignored.length)));
    setPreview(first);
  };
  /** Reads the file again with one column taken as something else. A column that had that meaning lets go of it. */
  const match = async (at: number, as: string) => {
    if (!preview) return;
    const columns = preview.headings.map((heading, i) => (i === at ? as : heading.as === as ? "" : heading.as));
    const again = await send<Preview>("POST", path, { file, columns }, false);
    if (again) setPreview(again);
  };
  const save = async () => {
    const answer = await send<{ added: number; left: number }>("POST", path, { file, save: true, likely, columns: preview?.headings.map(({ as }) => as) });
    if (answer) {
      setResult(answer);
      setPreview(null);
    }
  };

  const bad = preview?.rows.filter((row) => row.problems.length).length ?? 0;
  const like = preview?.rows.filter((row) => row.like).length ?? 0;
  const adding = (preview?.rows.length ?? 0) - bad - (likely ? 0 : like);
  return (
    <div className="grid gap-6">
      <label className="block font-semibold">
        Choose a CSV file
        <input type="file" accept=".csv,text/csv" disabled={busy} onChange={choose} className="mt-1.5 block w-full rounded-[14px] border-2 border-line bg-page p-3 font-normal" />
      </label>
      <Problem>{problem}</Problem>
      <p role="status" className="empty:hidden">{busy ? "Working on it…" : result && `Added ${count(result.added)}.${result.left ? ` ${result.left} left out.` : ""}`}</p>
      {result && <ButtonLink look="quiet" className="justify-self-start" href={`/studio/${org}/${part}`}>See your {noun}s</ButtonLink>}
      {preview && (
        <>
          <details open={matching}>
            <summary className="min-h-11 cursor-pointer content-center font-semibold">Check what each column is</summary>
            {preview.missing && <p className="mb-3 font-semibold">{`Which column is ${preview.missing}? Choose it here to go on.`}</p>}
            <div className="grid gap-4 rounded-[14px] bg-card p-5 sm:grid-cols-2 lg:grid-cols-3">
              {preview.headings.map(({ name, sample, as }, i) => (
                <div key={i} className="min-w-0">
                  <Pick label={name || `Column ${i + 1}, without a heading`} value={as} disabled={busy} empty="Leave it out" options={preview.choices} onChange={(e) => match(i, e.target.value)} />
                  {sample && <p className="mt-1 truncate text-sm text-soft">{`Such as ${sample}`}</p>}
                </div>
              ))}
            </div>
          </details>
          {preview.missing ? null : <>
          <div className="grid gap-1">
            <p className="font-semibold">Nothing is saved yet. {count(adding)} will be added.</p>
            {bad > 0 && <p>{count(bad)} with a problem will be left out. Fix the file and choose it again to include them.</p>}
            {preview.ignored.length > 0 && <p>These columns aren’t used: {preview.ignored.join(", ")}.</p>}
            {preview.noMoney && <p>Billing columns are left out, because your role doesn’t include money.</p>}
          </div>
          {like > 0 && <label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" checked={likely} onChange={(e) => setLikely(e.target.checked)} className="size-5 shrink-0 accent-red" />Also add the {like} that may be here already</label>}
          <Table label="What’s in the file" head={["Line", "Name", detail, also, "What happens"]}>
            {preview.rows.map((row) => (
              <tr key={row.line}>
                <td>{row.line}</td><td className="font-semibold">{row.name || "No name"}</td><td>{row.detail}</td><td>{row.email}</td>
                <td>
                  {row.problems.length ? <><Badge tone="bad">Problem</Badge> {row.problems.join(" ")}</> : row.like ? <><Badge tone="warn">{likely ? "Will be added" : "Left out"}</Badge> {row.like}</> : <Badge tone="good">Will be added</Badge>}
                </td>
              </tr>
            ))}
          </Table>
          <Button look="red" className="justify-self-start" disabled={busy || adding < 1} onClick={save}>Add {count(adding)}</Button>
          </>}
        </>
      )}
    </div>
  );
}
