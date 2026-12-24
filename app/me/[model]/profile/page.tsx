import type { Metadata } from "next";
import { SendPhotos } from "@/components/me/send-photos";
import { SendSizes } from "@/components/me/send-sizes";
import { Fold, Press, SaveForm } from "@/components/studio/save-form";
import { Card, Input, PageHead, TextLink } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { MOST_OFFERS, type OwnField, ownFields, ownProfile } from "@/lib/platform/me/profile";
import { pageModel } from "@/lib/platform/me/visit";
import { bookNames, books, sizes } from "@/lib/platform/models/rules";

export const metadata: Metadata = { title: "Profile" };

const most: Record<OwnField, number> = { email: 200, phone: 40, pronouns: 40, city: 80, languages: 200 };
const types: Partial<Record<OwnField, string>> = { email: "email", phone: "tel" };
const fields = Object.keys(ownFields) as OwnField[];

export default async function Page({ params }: { params: Promise<{ model: string }> }) {
  const visit = await pageModel((await params).model);
  const { details, measurements, photos, offers, asked, sizes: sent } = await ownProfile(visit);
  const { org, today, name } = visit;
  const base = `me/${visit.model_id}`;
  const src = (id: string, size = "small") => `/api/studio/${base}/photos/${id}?size=${size}`;
  const grid = "grid grid-cols-2 gap-4 sm:grid-cols-4";
  const picture = "aspect-4/5 w-full rounded-[14px] bg-line object-cover object-[50%_20%]";
  return (
    <>
      <PageHead title="Profile" note={`What ${org} has about you. Send anything that’s changed, and they’ll check it before it’s saved.`} />
      <div className="grid gap-5">
        <Card title="Your details">
          <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2">{fields.map((key) => <Fact key={key} name={ownFields[key]}>{details[key]}</Fact>)}</dl>
          {asked && (
            <div className="mt-4 rounded-[10px] bg-card p-4">
              <p className="font-semibold">Waiting for {org}</p>
              <ul>{fields.filter((key) => asked[key] !== undefined).map((key) => <li key={key} className="wrap-anywhere">{`${ownFields[key]}: ${asked[key] || "empty"}`}</li>)}</ul>
              <Press path={`${base}/details`} ask="Take back these changes?" about="changes to your details">Take back</Press>
            </div>
          )}
          <Fold title={asked ? "Change what you asked for" : "Ask to change them"}>
            <SaveForm path={`${base}/details`} method="PUT" button="Send to the agency">
              {fields.map((key) => <Input key={key} label={ownFields[key]} name={key} type={types[key]} maxLength={most[key]} defaultValue={asked?.[key] ?? details[key]} />)}
            </SaveForm>
          </Fold>
          <p className="text-soft">For your name or date of birth, ask {org}. This doesn’t change the email you sign in with: that’s under Account.</p>
        </Card>
        <Card title="Bank details"><p>Where {org} pays you. <TextLink href={`/${base}/bank`}>See or change them</TextLink></p></Card>
        <Card title="Your measurements">
          {measurements ? (
            <>
              <dl className="grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-4">
                {sizes.map(({ key, name: size }) => <Fact key={key} name={size}>{measurements[key] === null ? "" : key === "shoe" ? String(measurements.shoe) : `${measurements[key]} cm`}</Fact>)}
                <Fact name="Hair">{measurements.hair}</Fact>
                <Fact name="Eyes">{measurements.eyes}</Fact>
              </dl>
              <p className="mt-3 text-soft">{`Measured ${shortDay(measurements.takenOn)}`}</p>
            </>
          ) : <p className="text-soft">None yet.</p>}
          {sent && (
            <div className="mt-4 rounded-[10px] bg-card p-4">
              <p className="font-semibold">Waiting for {org}</p>
              <p className="wrap-anywhere">{[`Measured ${shortDay(sent.takenOn)}`, ...sizes.filter(({ key }) => sent[key] !== null).map(({ key, name: size }) => `${size} ${sent[key]}`), sent.hair && `Hair ${sent.hair}`, sent.eyes && `Eyes ${sent.eyes}`].filter(Boolean).join(", ")}</p>
              <Press path={`${base}/measurements`} ask="Take back these measurements?" about="new measurements">Take back</Press>
            </div>
          )}
          <Fold title="Send new measurements"><SendSizes path={`${base}/measurements`} latest={sent ?? measurements} today={today} /></Fold>
        </Card>
        <Card title="Send new photos">
          <p className="mb-4 text-soft">{org} chooses which ones go in your books. Until then only they can see them.</p>
          {offers.length < MOST_OFFERS ? <SendPhotos path={`${base}/photos`} room={MOST_OFFERS - offers.length} /> : <p>{`${MOST_OFFERS} photos are waiting already. Take one back, or wait for an answer.`}</p>}
          {offers.length > 0 && (
            <>
              <h3 className="mt-6 mb-3">Waiting for an answer</h3>
              <ul className={grid}>
                {offers.map((offer, i) => (
                  <li key={offer.id}>
                    <img src={src(offer.id)} alt={`${name}, photo ${i + 1} you sent`} loading="lazy" className={picture} />
                    {offer.note && <p className="mt-1 text-sm wrap-anywhere">{offer.note}</p>}
                    <Press path={`${base}/photos/${offer.id}`} ask="Take back this photo?" about={`photo ${i + 1} you sent`}>Take back</Press>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
        {books.map((book) => {
          const shown = photos.filter((photo) => photo.book === book);
          return (
            <Card key={book} title={bookNames[book]}>
              {shown.length ? (
                <ul className={grid}>{shown.map(({ id }, i) => <li key={id}><a href={src(id, "big")} target="_blank" rel="noreferrer"><img src={src(id)} alt={`${name}, ${bookNames[book].toLowerCase()} photo ${i + 1}. Opens larger in a new tab.`} loading="lazy" className={picture} /></a></li>)}</ul>
              ) : <p className="text-soft">No photos here yet.</p>}
            </Card>
          );
        })}
      </div>
    </>
  );
}
const Fact = ({ name, children }: { name: string; children: string }) => <div><dt className="text-soft">{name}</dt><dd className="font-semibold wrap-anywhere">{children || "–"}</dd></div>;
