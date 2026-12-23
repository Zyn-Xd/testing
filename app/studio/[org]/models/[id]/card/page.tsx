import { LinkMaker } from "@/components/studio/link-maker";
import { photoSrc } from "@/components/studio/models/badges";
import { CompCard } from "@/components/studio/models/comp-card";
import { PrintButton } from "@/components/studio/print-button";
import { ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { addDays, todayIn } from "@/lib/platform/bookings/days";
import { cardLinks } from "@/lib/platform/models/cards";
import { cardPhotos } from "@/lib/platform/models/rules";
import { can } from "@/lib/platform/permissions";
import { loadModel } from "../load";

export const metadata = { title: "Comp card" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { member, model } = await loadModel(params);
  const { org } = member;
  const src = (id: string) => photoSrc(org.handle, model.id, id, "big");
  const others = cardPhotos(model.photos, model.coverId);
  const canWrite = can(member.role, "write");
  const today = todayIn(org.timezone);

  return (
    <>
      <PageHead title="Comp card" note="It uses the cover and the portfolio photos you put on the card, or the first four if you haven’t picked any. It has no contact details or age on it.">
        <ButtonLink href={`/studio/${org.handle}/models/${model.id}`} look="quiet">Back to {model.name}</ButtonLink>
        <PrintButton />
      </PageHead>
      <CompCard
        name={model.name} agency={org.name} cover={model.coverId ? src(model.coverId) : undefined} others={others.map(({ id }) => src(id))}
        measurements={model.measurements[0] ?? null} blank="No measurements yet."
      />
      {canWrite && model.status !== "archived" && (
        <Card title="Send it as a link" className="mt-6">
          <LinkMaker path={`${org.handle}/models/${model.id}/card-links`} links={await cardLinks(member, model.id)} today={today} suggested={addDays(today, 30)} warning="Whoever has it can’t open the card any more.">
            <p>A page with this card and nothing else, for people without an account. It changes when you change the photos or measurements.{model.minor && ` ${model.name} is under 18, so the link leaves out measurements and digitals.`}</p>
          </LinkMaker>
        </Card>
      )}
    </>
  );
}
