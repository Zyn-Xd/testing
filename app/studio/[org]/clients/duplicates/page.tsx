import type { Metadata } from "next";
import { NotDuplicate, ShowAllAgain } from "@/components/studio/clients/apart";
import { Pager, TextLink } from "@/components/studio/clients/parts";
import { Badge, Card, Empty, PageHead } from "@/components/studio/ui";
import { clientsApart } from "@/lib/platform/clients/apart";
import { findGroups } from "@/lib/platform/clients/match";
import { allClients, pageNumber } from "@/lib/platform/clients/queries";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Duplicate clients" };
const SIZE = 15;
const MOST_SHOWN = 20;
type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const { org, role } = await pageMember((await params).org);
  const page = pageNumber((await searchParams).page);
  const [clients, apart] = await Promise.all([allClients(org.id), clientsApart(org.id)]);
  const groups = findGroups(clients, apart);
  const write = can(role, "write");
  const shown = groups.slice((page - 1) * SIZE, page * SIZE);
  const base = `/studio/${org.handle}/clients`;
  return (
    <>
      <PageHead title="Possible duplicates" note="Clients with the same email, website or name. They may still be different clients, so compare them first." />
      {shown.length ? (
        <div className="grid gap-4">
          {shown.map(({ reasons, clients: [first, ...others] }) => (
            <Card key={first.id}>
              <p className="mb-3 flex flex-wrap gap-2">{reasons.map((reason) => <Badge key={reason} tone="warn">{reason}</Badge>)}</p>
              <ul className="grid gap-2">
                {[first, ...others.slice(0, MOST_SHOWN - 1)].map((client) => (
                  <li key={client.id} className="flex flex-wrap items-center gap-x-5 [overflow-wrap:anywhere]">
                    <TextLink href={`${base}/${client.id}`}>{client.name}</TextLink>
                    <span className="text-soft">{[client.email, client.website].filter(Boolean).join(", ")}</span>
                    {client.status === "archived" && <Badge>Archived</Badge>}
                    {write && client !== first && <TextLink href={`${base}/${first.id}/merge?from=${client.id}`} aria-label={`Compare ${client.name} with ${first.name}`}>Compare and merge</TextLink>}
                    {write && client !== first && <NotDuplicate handle={org.handle} id={client.id} name={client.name} others={[first, ...others].filter((other) => other !== client).slice(0, 50).map((other) => other.id)} />}
                  </li>
                ))}
              </ul>
              {others.length >= MOST_SHOWN && <p className="mt-3">And {others.length + 1 - MOST_SHOWN} more. They appear as you merge these.</p>}
            </Card>
          ))}
        </div>
      ) : <Empty>{groups.length ? "There is nothing on this page." : "No clients look the same."}</Empty>}
      {write && apart.size > 0 && <ShowAllAgain handle={org.handle} count={apart.size} />}
      <Pager path={`${base}/duplicates`} query={{}} page={page} total={groups.length} size={SIZE} />
    </>
  );
}
