import { Pages } from "@/components/studio/pages";
import Link from "next/link";
import { Pick } from "@/components/studio/pick";
import { Faces } from "@/components/studio/face";
import { StatusBadge } from "@/components/studio/bookings/status-badge";
import { Views } from "@/components/studio/bookings/views";
import { Button, ButtonLink, Empty, Input, PageHead, Table } from "@/components/studio/ui";
import { datesText } from "@/lib/platform/bookings/days";
import { readFilters } from "@/lib/platform/bookings/input";
import { listBookings } from "@/lib/platform/bookings/queries";
import { statuses, statusNames } from "@/lib/platform/bookings/status";
import { branchChoices, listBranches } from "@/lib/platform/branches";
import { listCore } from "@/lib/platform/core";
import { peopleOn } from "@/lib/platform/models/faces";
import { moneyText } from "@/lib/platform/money";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Bookings" };

type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org);
  const { org, role } = member;
  const filters = readFilters(await searchParams);
  const [{ bookings, total, pages }, clients, models, branches] = await Promise.all([listBookings(member, filters), listCore("clients", org.id), listCore("models", org.id), listBranches(org.id)]);
  const people = await peopleOn(org, bookings.map((b) => b.id));
  const base = `/studio/${org.handle}/bookings`;
  const money = can(role, "money");
  const { page, ...chosen } = filters;
  const query = new URLSearchParams(Object.entries(chosen).filter(([, value]) => value));
  const pageLink = (n: number) => `${base}?${new URLSearchParams([...query, ["page", String(n)]])}`;
  const toChoice = ({ id, name }: { id: string; name: string }) => ({ value: id, name });
  const pageStyle = "inline-flex min-h-11 items-center font-semibold underline underline-offset-4";
  return (
    <>
      <PageHead title="Bookings" note={`${total} ${total === 1 ? "booking" : "bookings"}${query.size ? " found" : ""}`}>
        <ButtonLink look="quiet" href={`${base}/today`}>Today’s shoots</ButtonLink>
        <ButtonLink look="quiet" href={`${base}/travel`}>Travel</ButtonLink>
        <ButtonLink look="quiet" icon="calendar" href={`/api/studio/${org.handle}/bookings/calendar?${query}`}>Calendar file</ButtonLink>
        {total > 0 && <ButtonLink look="quiet" href={`/api/studio/${org.handle}/bookings/export?${query}`}>Spreadsheet</ButtonLink>}
        {!money && <ButtonLink look="quiet" href={`/studio/${org.handle}/reports/own`}>Reports</ButtonLink>}
        {can(role, "write") && <ButtonLink look="quiet" href={`${base}/import`}>Import</ButtonLink>}
        {can(role, "write") && <ButtonLink look="red" href={`${base}/new`}>Add a booking</ButtonLink>}
      </PageHead>
      <Views base={base} now="List" />
      <form role="search" className="mb-6 grid items-end gap-3 rounded-[14px] bg-card p-5 sm:grid-cols-2 lg:grid-cols-4">
        <Input label="Search" name="q" type="search" defaultValue={filters.q} maxLength={100} placeholder="Name, client or location" />
        <Pick label="Status" name="status" defaultValue={filters.status} empty="Any" options={statuses.map((value) => ({ value, name: statusNames[value] }))} />
        <Pick label="Client" name="client" defaultValue={filters.client} empty="Any" options={clients.map(toChoice)} />
        <Pick label="Model" name="model" defaultValue={filters.model} empty="Any" options={models.map(toChoice)} />
        {branches.length > 0 && <Pick label="Branch" name="branch" defaultValue={filters.branch} empty="Any" options={branchChoices(branches)} />}
        <Input label="From" name="from" type="date" defaultValue={filters.from} />
        <Input label="To" name="to" type="date" defaultValue={filters.to} />
        <div className="flex flex-wrap items-center gap-3"><Button type="submit">Show</Button>{query.size > 0 && <Link href={base} className={pageStyle}>Clear</Link>}</div>
      </form>
      {bookings.length > 0 ? (
        <Table label="Bookings" head={["Booking", "Dates", "Status", "Client", "Models", ...(money ? ["Fees"] : [])]}>
          {bookings.map((booking) => (
            <tr key={booking.id}>
              <td className="min-w-[180px]"><Link href={`${base}/${booking.id}`} className="font-semibold wrap-anywhere underline underline-offset-4">{booking.title}</Link>{booking.location && <span className="block text-[15px] text-soft">{booking.location}</span>}</td>
              <td className="min-w-[140px]">{datesText(booking.starts_on, booking.ends_on)}</td>
              <td className="whitespace-nowrap"><StatusBadge status={booking.status} expired={booking.expired} /></td>
              <td>{booking.client}</td>
              <td className="min-w-[200px]"><span className="flex items-center gap-3"><Faces people={people[booking.id] ?? []} most={3} /><span>{booking.models}</span></span></td>
              {money && <td className="text-right tabular-nums">{moneyText(booking.fees ?? 0, org.currency)}</td>}
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>{page > pages ? <>There’s nothing on this page. <Link href={pageLink(1)} className="font-semibold underline">Go to the first page</Link></> : query.size ? "No bookings match. Change the filters or clear them." : can(role, "write") ? <>No bookings yet. <Link href={`${base}/new`} className="font-semibold underline">Add the first one</Link></> : "No bookings yet."}</Empty>
      )}
      <Pages page={page} total={pages} size={1} to={pageLink} />
    </>
  );
}
