import Link from "next/link";
import { Pick } from "@/components/studio/pick";
import { Ticks } from "@/components/studio/ticks";
import { Button, Card, Input, tab } from "@/components/studio/ui";
import { columnsFor, type Spec, subjectsFor, sumsFor } from "@/lib/platform/reports/spec";
import { hows, periods, type Subject, subjectOf, times } from "@/lib/platform/reports/subjects";

export type Lists = Record<"clients" | "models" | "branches", { id: string; name: string }[]> & { labels: string[] };
const pairs = (list: Record<string, { name: string }>) => Object.entries(list).map(([value, { name }]) => ({ value, name }));
const words = (list: Record<string, string>) => Object.entries(list).map(([value, name]) => ({ value, name }));

/** The choices for a report. It's an ordinary form that opens the same page again, so every report has an address and works without waiting for scripts. */
export function Builder({ path, id, spec, money, lists }: { path: string; id: string; spec: Spec; money: boolean; lists: Lists }) {
  const subject: Subject = subjectOf(spec.subject);
  const sums = sumsFor(subject, money);
  return (
    <div className="mb-8 print:hidden">
      <nav aria-label="What it is about" className="mb-4 flex flex-wrap gap-1">
        {subjectsFor(money).map((key) => <Link key={key} href={`${path}?${new URLSearchParams({ ...(id && { id }), subject: key })}`} aria-current={key === spec.subject ? "page" : undefined} className={tab}>{subjectOf(key).name}</Link>)}
      </nav>
      <Card>
        <form key={JSON.stringify(spec)} action={path} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <input type="hidden" name="subject" value={spec.subject} />
          {id && <input type="hidden" name="id" value={id} />}
          <Pick label="When" name="period" defaultValue={spec.period} options={[...(subject.anytime ? [{ value: "any", name: "All of time" }] : []), ...words(periods)]} />
          <Input label="First day, if between two dates" name="from" type="date" defaultValue={spec.from} />
          <Input label="Last day" name="to" type="date" defaultValue={spec.to} />
          {Object.keys(subject.days).length > 1 && <Pick label="Going by" name="by" defaultValue={spec.by} options={pairs(subject.days)} />}
          <Pick label={subject.status.name} name="status" defaultValue={spec.status} empty={subject.status.any} options={words(subject.status.options)} />
          {subject.filters.client && <Pick label="Client" name="client" defaultValue={spec.client} empty="Any client" options={lists.clients} />}
          {subject.filters.model && <Pick label="Model" name="model" defaultValue={spec.model} empty="Any model" options={lists.models} />}
          {subject.filters.branch && lists.branches.length > 0 && <Pick label="Branch" name="branch" defaultValue={spec.branch} empty="Any branch" options={[...lists.branches, { value: "none", name: "No branch" }]} />}
          {subject.filters.label && lists.labels.length > 0 && <Pick label={subject.filters.label.name} name="label" defaultValue={spec.label} empty="Any" options={lists.labels.map((name) => ({ value: name, name }))} />}
          <Pick label="Put together by" name="group" defaultValue={spec.group} empty="Nothing, list each one" options={[...words(times), ...pairs(subject.groups)]} />
          {sums.length > 0 && <Pick label="Total" name="how" defaultValue={spec.how} options={words(hows)} />}
          {sums.length > 0 && <Pick label="Of" name="of" defaultValue={spec.of} empty="Nothing, only how many" options={sums.map(([value, { name }]) => ({ value, name }))} />}
          <Ticks legend="Columns, when each one is listed" name="column" on={spec.columns} options={columnsFor(subject, money).map(([value, { name }]) => ({ value, name }))} none="" />
          <div className="col-span-full"><Button type="submit">Show the report</Button></div>
        </form>
      </Card>
    </div>
  );
}
