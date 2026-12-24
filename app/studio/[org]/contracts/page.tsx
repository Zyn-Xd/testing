import { Pages, toPage } from "@/components/studio/pages";
import type { Metadata } from "next";
import { DocumentTable } from "@/components/studio/contracts/document-table";
import { SubMenu } from "@/components/studio/contracts/parts";
import { Pick } from "@/components/studio/pick";
import { Button, ButtonLink, Empty, Input, PageHead } from "@/components/studio/ui";
import { feesOk, readSearch } from "@/lib/platform/contracts/access";
import { todayIn } from "@/lib/platform/contracts/dates";
import { listDocuments } from "@/lib/platform/contracts/documents";
import { listCore } from "@/lib/platform/core";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Contracts" };
const statusNames = [["all", "All"], ["draft", "Drafts"], ["sent", "Waiting for signatures"], ["late", "Ran out of time"], ["completed", "Signed by everyone"], ["declined", "Declined"], ["cancelled", "Cancelled"]].map(([id, name]) => ({ id, name }));

export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const member = await pageMember((await params).org);
  const found = readSearch(await searchParams);
  const [{ documents, more }, clients, models] = await Promise.all([listDocuments(member, found), listCore("clients", member.org.id), listCore("models", member.org.id)]);
  const base = `/studio/${member.org.handle}/contracts`;
  const query = { q: found.search, status: found.status === "all" ? "" : found.status, client: found.client, model: found.model, job: found.job };
  const filtered = Object.values(query).some(Boolean);
  const choices = (rows: { id: string; name: string }[]) => [{ id: "", name: "Any" }, ...rows.map(({ id, name }) => ({ id, name }))];
  return (
    <>
      <PageHead title="Contracts" note={feesOk(member) ? undefined : "Contracts that contain fees aren’t shown to your role."}>{documents.length > 0 && <ButtonLink look="quiet" href={`/api/studio/${member.org.handle}/contracts/export?${new URLSearchParams(Object.entries(query).filter(([, value]) => value))}`}>Spreadsheet</ButtonLink>}{can(member.role, "write") && <ButtonLink href={`${base}/new`} look="red">New contract</ButtonLink>}</PageHead>
      <SubMenu base={base} open="" />
      <form className="mb-6 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
        <Input label="Search" name="q" type="search" defaultValue={found.search} placeholder="Title, client or model" maxLength={100} />
        <Pick label="Status" name="status" options={statusNames} defaultValue={found.status} />
        <Pick label="Client" name="client" options={choices(clients)} defaultValue={found.client} />
        <Pick label="Model" name="model" options={choices(models)} defaultValue={found.model} />
        {found.job && <input type="hidden" name="job" value={found.job} />}
        <Button type="submit" look="quiet" className="justify-center">Show</Button>
      </form>
      {documents.length ? <DocumentTable label="Contracts" base={base} today={todayIn(member.org.timezone)} documents={documents} /> : <Empty>{filtered || found.page > 1 ? <p>Nothing matches. <a href={base} className="font-semibold underline">Show every contract</a></p> : <p>No contracts yet. Start by adding a <a href={`${base}/templates`} className="font-semibold underline">template</a>, then make a contract from it.</p>}</Empty>}
      <Pages to={toPage(base, query)} page={found.page} more={more} />
    </>
  );
}
