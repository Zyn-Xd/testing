import Link from "next/link";
import { PlaceFields } from "@/components/studio/apartments/fields";
import { SaveForm } from "@/components/studio/save-form";
import { Card, Empty, PageHead, tab, Table, TextLink } from "@/components/studio/ui";
import { isDay } from "@/lib/format";
import { chartDays, listApartments } from "@/lib/platform/apartments/apartments";
import { sleepers } from "@/lib/platform/apartments/nights";
import { addDays, shortDay, todayIn } from "@/lib/platform/bookings/days";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Apartments" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<{ from?: string | string[] }> };

export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org);
  const { from: asked } = await searchParams;
  const base = `/studio/${member.org.handle}/apartments`;
  const from = isDay(asked) && asked > "1970-02" && asked < "9990" ? asked : todayIn(member.org.timezone);
  const days = chartDays(from);
  const places = await listApartments(member, days[0], days[days.length - 1]);
  return (
    <>
      <PageHead title="Apartments" note="Where models stay, and which beds are free each night." />
      <div className="grid gap-5">
        {places.length ? (
          <section>
            <nav aria-label="Days" className="mb-3 flex flex-wrap items-center gap-1"><h2 className="mr-auto text-3xl">{shortDay(days[0])} to {shortDay(days[days.length - 1])}</h2><Link href={`${base}?from=${addDays(from, -14)}`} className={tab}>Earlier</Link><Link href={base} className={tab}>Today</Link><Link href={`${base}?from=${addDays(from, 14)}`} className={tab}>Later</Link></nav>
            <Table label="Free beds each night" head={["Apartment", ...days.map((day) => shortDay(day).slice(0, -5))]}>
              {places.map((place) => (
                <tr key={place.id}>
                  <td className="min-w-[170px]"><TextLink href={`${base}/${place.id}`}>{place.name}</TextLink></td>
                  {days.map((day) => {
                    const here = sleepers(place.stays, day);
                    const free = place.beds - here.length;
                    return <td key={day} title={here.map(({ name }) => name).join(", ")} className={free ? "whitespace-nowrap" : "whitespace-nowrap bg-card font-semibold"}>{free > 0 ? `${free} free` : "Full"}</td>;
                  })}
                </tr>
              ))}
            </Table>
          </section>
        ) : <Empty><p>No apartments yet. Add one if you give models a place to stay.</p></Empty>}
        {places.some(({ stays }) => stays.length) && (
          <Card title="Who’s staying">
            <ul>{places.flatMap((place) => place.stays.map((stay) => <li key={stay.id} className="flex flex-wrap gap-x-3 border-t border-line py-3 first:border-0"><Link href={`/studio/${member.org.handle}/models/${stay.model_id}`} className="font-semibold underline underline-offset-4">{stay.name}</Link><span>{place.name}</span><span className="text-soft">{shortDay(stay.from_on)} to {shortDay(stay.until)}</span></li>))}</ul>
          </Card>
        )}
        {can(member.role, "money") && <Card title="Add an apartment"><SaveForm path={`${member.org.handle}/apartments`} button="Add apartment" numbers={["beds"]} amounts={["night_price"]} then={`${base}/:id`}><PlaceFields /></SaveForm></Card>}
      </div>
    </>
  );
}
