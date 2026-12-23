import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MergeButton } from "@/components/studio/clients/merge-button";
import { TextLink } from "@/components/studio/clients/parts";
import { Button, Empty, Input, PageHead, Table } from "@/components/studio/ui";
import { billingOf, contactsOf, findClient, jobsOf, logOf, searchClients, tagsOf, tasksOf } from "@/lib/platform/clients/queries";
import { clientTypes } from "@/lib/platform/clients/types";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Merge clients" };
type Props = { params: Promise<{ org: string; client: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** What to compare, in the order it's shown. Billing appears only for people who may see it. */
async function facts(orgId: string, id: string, money: boolean) {
  const [client, contacts, log, tasks, jobs, tags, billing] = await Promise.all([findClient(orgId, id), contactsOf(orgId, id), logOf(orgId, id, 1), tasksOf(orgId, id), jobsOf(orgId, id), tagsOf(orgId, id), money ? billingOf(orgId, id) : null]);
  if (!client || client.into_id) return null;
  const own: [string, string | number][] = [["Email", client.email], ["Type", clientTypes[client.type]], ["Website", client.website], ["Phone", client.phone], ["Where they came from", client.source], ["Notes", client.notes]];
  if (money) own.push(["Billing address", billing?.address ?? ""], ["Tax number", billing?.tax_number ?? ""], ["Days they have to pay", billing?.terms_days ?? ""]);
  return { client, own, moving: [["Tags", tags.join(", ")], ["Contacts", contacts.length], ["Calls, emails and meetings", log.total], ["Follow-ups to do", tasks.open.length], ["Bookings", jobs.total]] as [string, string | number][] };
}

export default async function Page({ params, searchParams }: Props) {
  const { org: handle, client: id } = await params;
  const { org, role } = await pageMember(handle, "write");
  const asked = await searchParams;
  const base = `/studio/${org.handle}/clients`;
  const money = can(role, "money");
  const keep = await facts(org.id, id, money);
  if (!keep) notFound();

  if (typeof asked.from === "string") {
    const from = asked.from === id ? null : await facts(org.id, asked.from, money);
    if (!from) notFound();
    return (
      <>
        <PageHead title="Merge clients" note={`Everything moves to ${keep.client.name}. Where both have something, ${keep.client.name}’s is used. The old details can still be seen on its page.`} />
        <Table label="The two clients" head={["", `Keep: ${keep.client.name}`, `Merge: ${from.client.name}`]}>
          {[...keep.own, ...keep.moving].map(([name, value], i) => <tr key={name}><th scope="row" className="border-t border-line align-top font-semibold">{name}</th><td className="align-top whitespace-pre-wrap [overflow-wrap:anywhere]">{value}</td><td className="align-top whitespace-pre-wrap [overflow-wrap:anywhere]">{[...from.own, ...from.moving][i][1]}</td></tr>)}
        </Table>
        <TextLink className="mt-3" href={`${base}/${from.client.id}/merge?from=${id}`}>Keep {from.client.name} instead</TextLink>
        <MergeButton org={org.handle} keep={{ id, name: keep.client.name }} from={{ id: from.client.id, name: from.client.name }} />
      </>
    );
  }

  const q = typeof asked.q === "string" ? asked.q.trim().slice(0, 100) : "";
  const found = q ? (await searchClients(org.id, { q, type: null, status: null, tag: "", page: 1 }, 20)).clients.filter((client) => client.id !== id) : [];
  return (
    <>
      <PageHead title={`Merge into ${keep.client.name}`} note="Find the other client. You can compare them before anything changes." />
      <form method="get" className="mb-6 flex flex-wrap items-end gap-3.5"><Input label="Search" name="q" type="search" defaultValue={q} maxLength={100} required /><Button type="submit">Search</Button></form>
      {found.length > 0 && <ul>{found.map((client) => <li key={client.id}><TextLink href={`${base}/${id}/merge?from=${client.id}`}>{client.name}</TextLink> <span className="text-soft">{client.email}</span></li>)}</ul>}
      {q && !found.length && <Empty>No other clients match.</Empty>}
    </>
  );
}
