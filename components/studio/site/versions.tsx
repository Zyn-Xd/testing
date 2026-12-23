"use client";

import { Badge, Problem, Table, TextButton } from "../ui";
import { useSend } from "../use-send";

type Version = { id: string; number: number; when: string; by: string; live: boolean };

export function Versions({ handle, versions }: { handle: string; versions: Version[] }) {
  const { send, busy, problem } = useSend();
  const go = (v: Version, to: "live" | "draft") => {
    const ask = to === "live" ? `Show version ${v.number} to visitors now? Your draft stays as it is.` : `Replace the whole draft with version ${v.number}? Changes in the draft that were never published are lost.`;
    if (confirm(ask)) void send("POST", `${handle}/site/versions/${v.id}`, { to });
  };
  return (
    <div className="grid gap-4">
      <Problem>{problem}</Problem>
      <Table label="Published versions" head={["Version", "Published", "By", "Actions"]}>
        {versions.map((v) => (
          <tr key={v.id}>
            <td className="font-semibold whitespace-nowrap">{v.number} {v.live && <Badge tone="good">Online now</Badge>}</td><td>{v.when}</td><td>{v.by}</td>
            <td><div className="flex flex-wrap gap-x-2">
              <a href={`/m/${handle}?version=${v.number}`} target="_blank" className="inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4">Look<span className="sr-only"> at version {v.number} in a new tab</span></a>
              {!v.live && <TextButton disabled={busy} onClick={() => go(v, "live")}>Put online<span className="sr-only"> version {v.number}</span></TextButton>}
              <TextButton disabled={busy} onClick={() => go(v, "draft")}>Copy to draft<span className="sr-only"> version {v.number}</span></TextButton>
            </div></td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
