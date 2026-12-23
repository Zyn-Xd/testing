import Link from "next/link";
import { Choose } from "@/components/studio/castings/parts";
import { PageLinks } from "@/components/studio/castings/page-links";
import { Badge, Button, ButtonLink, Empty, Input, PageHead, Table } from "@/components/studio/ui";
import { dayName } from "@/lib/format";
import { listCastings } from "@/lib/platform/castings/castings";
import { daysText, onlyText, pageNumber } from "@/lib/platform/castings/pages";
import { dayIn, statuses, statusNames } from "@/lib/platform/castings/rules";
import { listCore } from "@/lib/platform/core";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Castings" };

type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const { org, role } = await pageMember((await params).org);
  const asked = await searchParams;
  const status = statuses.find((s) => s === asked.status) ?? "";
  const [client, search, page] = [onlyText(asked.client), onlyText(asked.search).trim(), pageNumber(asked.page)];
  const [{ castings, more }, clients] = await Promise.all([listCastings(org.id, { status, client, search, page }), listCore("clients", org.id)]);
  const base = `/studio/${org.handle}/castings`;
  const filtered = Boolean(status || client || search);
  const today = dayIn(org.timezone, Date.now());
  return (
    <>
      <PageHead title="Castings">
        <ButtonLink look="quiet" href={`${base}/packages`}>Packages</ButtonLink>
        {can(role, "write") && <ButtonLink look="red" href={`${base}/new`}>New casting</ButtonLink>}
      </PageHead>
      <form className="mb-6 grid items-end gap-4 sm:grid-cols-[1fr_180px_220px_auto]">
        <Input label="Search titles" name="search" type="search" defaultValue={search} maxLength={120} />
        <Choose label="Status" name="status" none="Any" choices={statuses.map((s) => ({ id: s, name: statusNames[s] }))} defaultValue={status} />
        <Choose label="Client" name="client" none="Any" choices={clients.map(({ id, name }) => ({ id, name }))} defaultValue={client} />
        <Button type="submit" look="quiet" className="justify-center">Show</Button>
      </form>
      {castings.length ? (
        <Table label="Castings" head={["Casting", "Client", "Shoot", "Deadline", "Chosen", "Status"]}>
          {castings.map((c) => (
            <tr key={c.id}>
              <td><Link href={`${base}/${c.id}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{c.title}</Link></td>
              <td>{c.client_name ?? "None"}</td>
              <td>{daysText(c.shoot_from, c.shoot_to) || "Not set"}</td>
              <td>{c.deadline ? dayName(c.deadline, "en", "short") : "None"}{c.status === "open" && c.deadline && c.deadline < today && <> <Badge tone="warn">Passed</Badge></>}</td>
              <td className="whitespace-nowrap">{c.chosen} of {c.wanted}<span className="block text-[15px] text-soft">{c.people} put forward</span></td>
              <td><Badge tone={c.status === "open" ? "good" : "plain"}>{statusNames[c.status]}</Badge></td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>{filtered ? <p>No castings match. <Link href={base} className="font-semibold underline">Show them all</Link></p> : page > 1 ? <p>There’s nothing on this page.</p> : <p>No castings yet.{can(role, "write") && " Start one with “New casting”: write the brief, then put your models forward."}</p>}</Empty>
      )}
      <PageLinks path={base} query={{ status, client, search }} page={page} more={more} />
    </>
  );
}
