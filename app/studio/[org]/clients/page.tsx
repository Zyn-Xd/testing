import type { Metadata } from "next";
import { Pager, Pick, TextLink } from "@/components/studio/clients/parts";
import { Badge, Button, ButtonLink, Empty, Input, PageHead, Table } from "@/components/studio/ui";
import { dayName } from "@/lib/format";
import { PAGE, pageNumber, searchClients, tagsInUse, todayIn } from "@/lib/platform/clients/queries";
import { clientTypes, typeKeys } from "@/lib/platform/clients/types";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Clients" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const { org, role } = await pageMember((await params).org);
  const asked = await searchParams;
  const one = (key: string) => (typeof asked[key] === "string" ? asked[key].trim().slice(0, 100) : "");
  const query = { q: one("q"), type: one("type"), status: one("status"), tag: one("tag") };
  const page = pageNumber(asked.page);
  const [{ clients, total }, tags] = await Promise.all([
    searchClients(org.id, { q: query.q, tag: query.tag, type: typeKeys.find((key) => key === query.type) ?? null, status: query.status === "all" ? null : query.status === "archived" ? "archived" : "active", page }),
    tagsInUse(org.id),
  ]);
  const base = `/studio/${org.handle}/clients`;
  const canWrite = can(role, "write");
  const filtered = Object.values(query).some(Boolean);
  const today = todayIn(org);
  return (
    <>
      <PageHead title="Clients">
        {canWrite && <ButtonLink look="red" href={`${base}/new`}>Add a client</ButtonLink>}
        <ButtonLink look="quiet" href={`${base}/tasks`}>Follow-ups</ButtonLink>
      </PageHead>
      <form method="get" className="mb-4 grid items-end gap-3.5 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
        <Input label="Search" name="q" type="search" defaultValue={query.q} maxLength={100} />
        <Pick label="Type" name="type" defaultValue={query.type} options={[["", "Any"], ...typeKeys.map((key) => [key, clientTypes[key]] as const)]} />
        <Pick label="Status" name="status" defaultValue={query.status} options={[["", "Active"], ["archived", "Archived"], ["all", "All"]]} />
        <Pick label="Tag" name="tag" defaultValue={tags.find((tag) => tag.toLowerCase() === query.tag.toLowerCase()) ?? ""} options={[["", "Any"], ...tags.map((tag) => [tag, tag] as const)]} />
        <Button type="submit">Show</Button>
      </form>
      <div className="mb-5 flex flex-wrap items-center gap-x-6">
        <span role="status">{total} found</span>
        {filtered && <TextLink href={base}>Clear filters</TextLink>}
        {canWrite && <TextLink href={`${base}/import`}>Import a spreadsheet</TextLink>}
        <a href={`/api/studio/${org.handle}/clients/export`} download className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Export all as a spreadsheet</a>
        <TextLink href={`${base}/duplicates`}>Find duplicates</TextLink>
      </div>
      {clients.length ? (
        <Table label="Clients" head={["Name", "Type", "Main contact", "Tags", "Next follow-up"]}>
          {clients.map((client) => (
            <tr key={client.id}>
              <td className="min-w-[180px]"><TextLink href={`${base}/${client.id}`}>{client.name}</TextLink> {client.status === "archived" && <Badge>Archived</Badge>}<div className="text-[15px] text-soft">{client.email}</div></td>
              <td>{clientTypes[client.type]}</td>
              <td>{client.contact}</td>
              <td>{client.tags}</td>
              <td className="whitespace-nowrap">{client.due_on && dayName(client.due_on, "en", "short")} {client.due_on && client.due_on < today && <Badge tone="bad">Overdue</Badge>}</td>
            </tr>
          ))}
        </Table>
      ) : <Empty>{total ? "There is nothing on this page." : filtered ? "No clients match. Try fewer filters." : `No clients yet.${canWrite ? " Add one, or import a spreadsheet." : ""}`}</Empty>}
      <Pager path={base} query={query} page={page} total={total} size={PAGE} />
    </>
  );
}
