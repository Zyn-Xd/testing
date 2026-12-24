import { PlaceFields, StayFields } from "@/components/studio/apartments/fields";
import { Pick } from "@/components/studio/pick";
import { Fold, Press, SaveForm } from "@/components/studio/save-form";
import { Badge, ButtonLink, Card, Empty, PageHead, TextLink } from "@/components/studio/ui";
import { getApartment } from "@/lib/platform/apartments/apartments";
import { nights, type Stay, stayText } from "@/lib/platform/apartments/nights";
import { shortDay, todayIn } from "@/lib/platform/bookings/days";
import { orMissing } from "@/lib/platform/bookings/missing";
import { listCore } from "@/lib/platform/core";
import { moneyText } from "@/lib/platform/money";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Apartment" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const member = await pageMember(handle);
  const { org, role } = member;
  const place = await orMissing(getApartment(member, id));
  const money = can(role, "money");
  const models = money ? await listCore("models", org.id) : [];
  const today = todayIn(org.timezone);
  const api = `${org.handle}/apartments/${place.id}`;
  const [now, over] = [place.stays.filter((stay) => stay.until > today).reverse(), place.stays.filter((stay) => stay.until <= today)];
  const row = (stay: Stay) => {
    const price = stay.night_price;
    const total = price && nights(stay) * price;
    return (
      <li key={stay.id} className="border-t border-line py-3 first:border-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <TextLink href={`/studio/${org.handle}/models/${stay.model_id}`}>{stay.name}</TextLink><span>{stayText(stay)}</span>
          {price !== undefined && <span className="tabular-nums">{total ? moneyText(total, org.currency) : "Free"}</span>}
          {stay.charge_id ? <Badge tone="good">Charged to them</Badge> : total ? stay.told_on ? <Badge>Told on {shortDay(stay.told_on)}</Badge> : <Badge tone="warn">Not told the price</Badge> : null}
          {money && !stay.charge_id && total !== 0 && stay.told_on && stay.from_on <= today && <Press path={`${api}/stays/${stay.id}`} method="POST" about={stay.name} ask={`Take ${moneyText(total ?? 0, org.currency)} off what ${stay.name} is owed?`}>Charge it to them</Press>}
          {money && !stay.charge_id && <Press path={`${api}/stays/${stay.id}`} about={stay.name} ask={`Delete the stay of ${stay.name}?`}>Delete</Press>}
        </div>
        {money && !stay.charge_id && <Fold title="Change"><SaveForm key={`${stay.from_on}${stay.until}${price}${stay.told_on}`} path={`${api}/stays/${stay.id}`} method="PUT" button="Save stay" amounts={["night_price"]}><StayFields stay={stay} today={today} /></SaveForm></Fold>}
      </li>
    );
  };
  return (
    <>
      <PageHead title={place.name} note={place.beds === 1 ? "1 bed" : `${place.beds} beds`}><ButtonLink look="quiet" href={`/studio/${org.handle}/apartments`}>All apartments</ButtonLink></PageHead>
      <div className="grid gap-5">
        {(place.address || place.arriving) && <Card title="Where"><p className="wrap-anywhere whitespace-pre-line">{place.address}</p>{place.arriving && <p className="mt-3 wrap-anywhere whitespace-pre-line text-soft">{place.arriving}</p>}</Card>}
        <Card title="Staying now and next">{now.length ? <ul>{now.map(row)}</ul> : <p className="text-soft">Nobody.</p>}</Card>
        {money && (
          <Card title="Give someone a bed">
            <SaveForm path={`${api}/stays`} button="Add stay" amounts={["night_price"]}><Pick label="Model" name="model_id" required defaultValue="" empty="Choose a model" options={models.filter(({ status }) => status !== "archived")} className="sm:col-span-2" /><StayFields price={place.night_price} today={today} /></SaveForm>
            <p className="mt-3 max-w-[68ch] text-soft">Tell them the price before they arrive. It shows on their own page, and you can only charge for a stay when they knew beforehand.</p>
          </Card>
        )}
        {over.length > 0 && <Card title="Earlier"><ul>{over.map(row)}</ul></Card>}
        {money ? <Card title="Details"><SaveForm path={api} method="PUT" button="Save" numbers={["beds"]} amounts={["night_price"]}><PlaceFields place={place} /></SaveForm>{!now.length && <div className="mt-3"><Press path={api} about={place.name} ask={`Delete ${place.name}? Earlier stays go with it. Costs already charged stay.`} then={`/studio/${org.handle}/apartments`}>Delete this apartment</Press></div>}</Card> : !place.stays.length && <Empty><p>Nobody has stayed here yet.</p></Empty>}
      </div>
    </>
  );
}
