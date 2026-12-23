import Link from "next/link";
import { Pages } from "@/components/studio/team/pages";
import { Pick } from "@/components/studio/team/pick";
import { Button, ButtonLink, Empty, Input, PageHead, Table } from "@/components/studio/ui";
import { pageMember } from "@/lib/platform/session";
import { historyChoices, LINES_A_PAGE, readFilter, readHistory } from "@/lib/platform/team/history";
import { whenText } from "@/lib/platform/team/time";

export const metadata = { title: "History" };

type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const { org } = await pageMember((await params).org, "manage");
  const filter = readFilter(await searchParams);
  const [{ lines, total }, { people, actions }] = await Promise.all([readHistory(org, filter), historyChoices(org.id)]);
  const base = `/studio/${org.handle}/team/history`;
  const { page, ...asked } = filter;
  const chosen = Object.entries(asked).filter(([, value]) => value);
  return (
    <>
      <PageHead title="History" note={`${total} ${total === 1 ? "line" : "lines"}. Times are in ${org.timezone.replaceAll("_", " ")}.`}>
        {total > 0 && <ButtonLink look="quiet" href={`/api/studio/${org.handle}/team/history/export?${new URLSearchParams(chosen.map(([key, value]) => [key, String(value)]))}`} download>Download as a spreadsheet</ButtonLink>}
      </PageHead>
      <form action={base} className="mb-6 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Pick label="Person" name="person" defaultValue={filter.person} choices={[["", "Everyone"], ...people]} />
        <Pick label="What happened" name="action" defaultValue={filter.action} choices={[["", "Anything"], ...actions.map((a) => [a, a] as const)]} />
        <Input label="About" name="words" defaultValue={filter.words} maxLength={100} />
        <Input label="From" name="from" type="date" defaultValue={filter.from} />
        <Input label="To" name="to" type="date" defaultValue={filter.to} />
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit">Show</Button>
          {chosen.length > 0 && <Link href={base} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Clear</Link>}
        </div>
      </form>
      {lines.length ? (
        <Table label="History" head={["When", "Who", "What", "About"]}>
          {lines.map((line) => (
            <tr key={line.id}>
              <td className="whitespace-nowrap">{whenText(line.created_at, org.timezone)}</td>
              <td>{line.name ?? "A deleted account"}</td>
              <td>{line.action}</td>
              <td className="[overflow-wrap:anywhere]">{line.subject}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty><p>{chosen.length ? "Nothing matches. Try fewer filters." : page > 1 ? "There’s nothing this far back." : "Nothing yet. Changes your team makes will be listed here."}</p></Empty>
      )}
      <Pages page={page} total={total} size={LINES_A_PAGE} address={(n) => `${base}?${new URLSearchParams([...chosen.map(([key, value]) => [key, String(value)]), ["page", String(n)]])}`} />
    </>
  );
}
