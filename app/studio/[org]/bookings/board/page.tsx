import Link from "next/link";
import { Board } from "@/components/studio/bookings/board";
import { Pick } from "@/components/studio/bookings/pick";
import { Views } from "@/components/studio/bookings/views";
import { Button, ButtonLink, Empty, PageHead } from "@/components/studio/ui";
import { readFilters } from "@/lib/platform/bookings/input";
import { boardBookings } from "@/lib/platform/bookings/queries";
import { branchChoices, listBranches } from "@/lib/platform/branches";
import { listCore } from "@/lib/platform/core";
import { peopleOn } from "@/lib/platform/models/faces";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Bookings board" };

type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org);
  const { model, branch } = readFilters(await searchParams);
  const [{ bookings, full }, models, branches] = await Promise.all([boardBookings(member, { model, branch }), listCore("models", member.org.id), listBranches(member.org.id)]);
  const narrowed = Boolean(model || branch);
  const people = await peopleOn(member.org, bookings.map((b) => b.id));
  const base = `/studio/${member.org.handle}/bookings`;
  const canWrite = can(member.role, "write");
  return (
    <>
      <PageHead title="Bookings" note="The 30 latest done and cancelled bookings are here. The list has them all.">{canWrite && <ButtonLink look="red" href={`${base}/new`}>Add a booking</ButtonLink>}</PageHead>
      <Views base={base} now="Board" />
      <form role="search" className="mb-6 flex flex-wrap items-end gap-3">
        <Pick label="Model" name="model" defaultValue={model} empty="Everyone" options={models.filter((m) => m.status !== "archived" || m.id === model).map(({ id, name }) => ({ value: id, name }))} />
        {branches.length > 0 && <Pick label="Branch" name="branch" defaultValue={branch} empty="Any" options={branchChoices(branches)} />}
        <Button type="submit" look="quiet">Show</Button>
        {narrowed && <Link href={`${base}/board`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Clear</Link>}
      </form>
      {full && <p className="mb-4 font-semibold">Only the soonest 200 open bookings fit here. Use the list to find the others.</p>}
      {bookings.length ? <Board handle={member.org.handle} bookings={bookings} people={people} canWrite={canWrite} /> : <Empty>{narrowed ? "No bookings match. Choose someone else or clear the filter." : "No bookings yet. They’ll show here by status once you add one."}</Empty>}
    </>
  );
}
