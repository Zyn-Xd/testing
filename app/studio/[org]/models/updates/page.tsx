import Link from "next/link";
import { Fold, Press, SaveForm } from "@/components/studio/save-form";
import { ButtonLink, Card, Empty, Input, PageHead, Table } from "@/components/studio/ui";
import { bookNames, books } from "@/lib/platform/models/rules";
import { waitingUpdates } from "@/lib/platform/models/updates";
import { pageMember } from "@/lib/platform/session";
import { whenText } from "@/lib/platform/team/time";

export const metadata = { title: "Sent by models" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "write");
  const { offers, updates } = await waitingUpdates(org.id);
  const base = `/studio/${org.handle}/models`;
  const api = `${org.handle}/models/updates`;
  const link = "font-semibold wrap-anywhere underline underline-offset-4";
  const people = [...new Map(offers.map((offer) => [offer.model_id, offer.model]))];
  return (
    <>
      <PageHead title="Sent by models" note="Photos, details and measurements from models with an account. Nothing changes until you say yes."><ButtonLink href={base} look="quiet">All models</ButtonLink></PageHead>
      <div className="grid gap-5">
        {updates.map((update) => (
          <Card key={update.id}>
            <h2 className="mb-1 text-xl"><Link href={`${base}/${update.model_id}`} className={link}>{update.model}</Link></h2>
            <p className="mb-3 text-soft">{`New ${update.kind}, sent ${whenText(update.created_at, org.timezone)}`}</p>
            <Table label={`New ${update.kind} for ${update.model}`} head={["What", "Now", "New"]}>
              {update.lines.map((line) => <tr key={line.name}><td>{line.name}</td><td className="wrap-anywhere text-soft">{line.now || "–"}</td><td className="font-semibold wrap-anywhere">{line.next || "Empty"}</td></tr>)}
            </Table>
            <div className="mt-4 grid gap-2">
              <SaveForm path={`${api}/${update.id}`} method="PUT" button="Save them"><input type="hidden" name="answer" value="yes" /></SaveForm>
              <Fold title="Turn them down">
                <SaveForm path={`${api}/${update.id}`} method="PUT" button="Turn down" className="flex flex-wrap items-end gap-3">
                  <input type="hidden" name="answer" value="no" />
                  <Input label="Why not (optional, they see it)" name="reply" maxLength={200} />
                </SaveForm>
              </Fold>
            </div>
          </Card>
        ))}
        {people.map(([id, name]) => (
          <Card key={id}>
            <h2 className="mb-3 text-xl"><Link href={`${base}/${id}`} className={link}>{name}</Link></h2>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(190px,1fr))]">
              {offers.filter((offer) => offer.model_id === id).map((offer, i) => {
                const src = `/api/studio/${api}/photos/${offer.id}`;
                const what = `photo ${i + 1} from ${name}`;
                return (
                  <li key={offer.id} className="grid content-start gap-1">
                    <a href={src} target="_blank" rel="noreferrer"><img src={`${src}?size=small`} alt={`${name}, photo ${i + 1}. Opens larger in a new tab.`} loading="lazy" className="aspect-4/5 w-full rounded-[14px] bg-line object-cover object-[50%_20%]" /></a>
                    <p className="text-sm wrap-anywhere text-soft">{[whenText(offer.created_at, org.timezone), offer.note].filter(Boolean).join(". ")}</p>
                    <div className="flex flex-wrap">
                      {books.map((book) => <Press key={book} path={`${api}/photos/${offer.id}`} method="PUT" body={{ answer: "yes", book }} about={what}>{`Add to ${bookNames[book].toLowerCase()}`}</Press>)}
                      <Press path={`${api}/photos/${offer.id}`} method="PUT" body={{ answer: "no" }} ask="Turn down this photo? It’s deleted here, and they’re told you didn’t use it." about={what}>Turn down</Press>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}
        {updates.length + offers.length === 0 && <Empty><p>Nothing waiting. When a model sends photos or new details from their account, they show here.</p></Empty>}
      </div>
    </>
  );
}
