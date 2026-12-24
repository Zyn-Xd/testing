import type { ReactNode } from "react";
import { Badge, ButtonLink, Card, PageHead, Table } from "@/components/studio/ui";
import { exampleOf, PAGE, type Part, parts, partKeys, type ProblemCode, problems, RATE, scopeKeys, scopes, cursorOf } from "@/lib/platform/api/parts";
import { pageMember } from "@/lib/platform/session";
import { siteAddress } from "@/lib/server/address";

export const metadata = { title: "Guide for programmers" };
const kinds = { text: "text", day: "day, as 2026-06-01", time: "moment, in UTC", whole: "whole number", json: "list or object" };
const Code = ({ children, label }: { children: string; label: string }) => <pre tabIndex={0} role="region" aria-label={label} className="overflow-x-auto rounded-[10px] bg-card p-4 text-sm leading-relaxed"><code>{children}</code></pre>;
const Word = ({ children }: { children: ReactNode }) => <code className="rounded bg-card px-1.5 py-0.5 text-[0.9em]">{children}</code>;

/** Made from the same list the answers are made from, so it is right for as long as they are. */
export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "manage");
  const root = `${await siteAddress()}/api/v1`;
  const json = (value: unknown) => JSON.stringify(value, null, 2);
  const ask = (path: string) => `curl -H "Authorization: Bearer studio_YOUR_KEY" "${root}${path}"`;
  return (
    <>
      <PageHead title="Guide for programmers" note="How a program of yours reads this workspace with a key."><ButtonLink look="quiet" href={`/studio/${org.handle}/team/connections`}>Keys</ButtonLink></PageHead>
      <div className="grid gap-8 [&_section]:min-w-0">
        <Card title="Start here">
          <div className="grid gap-4">
            <p>Send the key with every request. This one says what your key can read:</p>
            <Code label="First request">{ask("")}</Code>
            <p>A key belongs to one workspace and only ever sees that one. It reads and never changes anything. Keep it on a server: a page in a browser would show it to everyone who visits, so browsers on other sites are turned away.</p>
          </div>
        </Card>
        <Card title="Lists">
          <div className="grid gap-4">
            <p>A list comes a page at a time, with what changed longest ago first.</p>
            <ul className="grid list-disc gap-2 pl-5">
              <li><Word>limit</Word> {`is how many to send, up to ${PAGE.most}. Without it you get ${PAGE.usual}.`}</li>
              <li><Word>cursor</Word> is where to go on from. Send back <Word>next_cursor</Word> from the page before, as it is. When it is null there is no more for now.</li>
              <li><Word>updated_since</Word> leaves out what hasn’t changed since a moment, such as 2026-05-14T09:30:00Z.</li>
            </ul>
            <p>To keep a copy up to date, note the time you begin, and next time ask for what changed since a minute before it. You may see a record twice, so match on <Word>id</Word>. A record that was deleted just stops being there, so read the whole list now and then.</p>
            <p>{`Amounts are whole pence, or cents, or whatever is smallest in ${org.currency}. A key can be used ${RATE.uses} times a minute.`}</p>
          </div>
        </Card>
        {partKeys.map((key) => {
          const part: Part = parts[key];
          const example = exampleOf(part, scopeKeys);
          return (
            <Card key={key} title={part.name}>
              <div className="grid gap-4">
                <p>{`Needs a key that can read ${scopes[part.scope].name.toLowerCase()}.`}</p>
                <Code label={`Requests for ${part.name.toLowerCase()}`}>{`${ask(`/${part.at}?limit=2`)}\n${ask(`/${part.at}/${example.id}`)}`}</Code>
                <Table label={`Fields of ${part.name.toLowerCase()}`} head={["Field", "Kind", "What it is"]}>
                  {Object.entries(part.fields).map(([name, field]) => <tr key={name}><td><code>{name}</code></td><td className="whitespace-nowrap">{kinds[field.kind]}</td><td className="min-w-56">{field.note}{field.money && <> <Badge>Needs money too</Badge></>}</td></tr>)}
                </Table>
                <details><summary className="min-h-11 content-center font-semibold">An example answer</summary><Code label={`Example answer for ${part.name.toLowerCase()}`}>{json({ data: [example], next_cursor: cursorOf(Date.parse(String(example.updated_at)), String(example.id)) })}</Code></details>
              </div>
            </Card>
          );
        })}
        <Card title="When something is wrong">
          <div className="grid gap-4">
            <p>The answer always has the same form. Test for <Word>code</Word>, which stays the same, and show the message to a person.</p>
            <Code label="Example problem">{json({ error: { code: "not_found", message: problems.not_found.note } })}</Code>
            <Table label="Problems" head={["Status", "Code", "What it means"]}>
              {(Object.keys(problems) as ProblemCode[]).map((code) => <tr key={code}><td className="tabular-nums">{problems[code].status}</td><td><code>{code}</code></td><td className="min-w-56">{problems[code].note}</td></tr>)}
            </Table>
          </div>
        </Card>
        <Card title="What is never sent">
          <p>Notes, files, messages, dates of birth, passports and other papers, bank details, models’ and contacts’ own email addresses and phone numbers, and the measurements of anyone under 18.</p>
        </Card>
      </div>
    </>
  );
}
