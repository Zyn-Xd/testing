import type { Metadata } from "next";
import { Facts } from "@/components/me/work";
import { PrintStyle } from "@/components/studio/money/print";
import { PrintButton } from "@/components/studio/print-button";
import { ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { dayName } from "@/lib/format";
import { datesText } from "@/lib/platform/bookings/days";
import { orMissing } from "@/lib/platform/bookings/missing";
import { pageModel } from "@/lib/platform/me/visit";
import { loadItinerary } from "@/lib/platform/shoots/itinerary";
import { itineraryDays } from "@/lib/platform/shoots/itinerary-lines";

export const metadata: Metadata = { title: "Itinerary" };

export default async function Page({ params }: { params: Promise<{ model: string; job: string }> }) {
  const { model, job } = await params;
  const visit = await pageModel(model);
  const plan = await orMissing(loadItinerary(visit, job));
  const days = itineraryDays(plan);
  const length = days.filter(({ shoot }) => shoot).length;
  const base = `/me/${visit.model_id}`;
  return (
    <>
      <PageHead title="Itinerary" note="Your plans for this job, in order">
        <ButtonLink href={`${base}/work`} look="quiet">All work</ButtonLink>
        <ButtonLink href={`/api/studio${base}/work/${plan.id}/calendar`} look="quiet" icon="calendar">Calendar file</ButtonLink>
        <PrintButton quiet />
      </PageHead>
      <PrintStyle />
      <article id="paper" className="grid gap-5">
        <Card>
          <h2 className="text-3xl wrap-anywhere">{plan.title}</h2>
          <p className="mt-1 text-xl">{datesText(plan.starts_on, plan.ends_on)}</p>
          <Facts facts={[["For", visit.name], ["Client", plan.client], ["Call time", plan.call_time], ["Where", plan.location], ["Notes", plan.notes], ["To pack", plan.pack.join(", ")]]} />
        </Card>
        {days.map(({ day, shoot, steps }) => (
          <section key={day} data-keep className="rounded-[14px] border border-line bg-field p-5">
            <h2 className="text-xl">{dayName(day)}</h2>
            {shoot !== null && <p className="text-soft">{length > 1 ? `Day ${shoot} of ${length} of the job` : "The day of the job"}</p>}
            {steps.length ? (
              <ol className="mt-3 grid gap-3">
                {steps.map((step, i) => (
                  <li key={i} className="grid grid-cols-[56px_1fr] gap-x-3">
                    <b className="font-semibold tabular-nums">{step.time || "–"}</b>
                    <span className="min-w-0 wrap-anywhere">{step.what}{step.detail && <span className="block whitespace-pre-line text-soft">{step.detail}</span>}{step.reference && <span className="block text-soft">{`Reference ${step.reference}`}</span>}</span>
                  </li>
                ))}
              </ol>
            ) : <p className="mt-2 text-soft">Nothing planned for this day yet.</p>}
          </section>
        ))}
        {plan.contacts.length > 0 && (
          <Card title="Who’s who">
            <ul className="grid gap-4 sm:grid-cols-2">{plan.contacts.map((person, i) => <li key={i} className="wrap-anywhere"><b className="font-semibold">{person.name}</b>{person.role && `, ${person.role}`}{person.phone && <a className="block underline underline-offset-4" href={`tel:${person.phone.replace(/[^\d+]/g, "")}`}>{person.phone}</a>}{person.email && <a className="block underline underline-offset-4" href={`mailto:${person.email}`}>{person.email}</a>}</li>)}</ul>
          </Card>
        )}
        <p className="text-soft">{`Times are local to each place. If something looks wrong, ask ${visit.org}.`}</p>
      </article>
    </>
  );
}
