import { ConsentForm, DropConsent } from "@/components/studio/models/consents";
import { Badge, ButtonLink, Card, Empty, PageHead } from "@/components/studio/ui";
import { addDays, datesText, todayIn } from "@/lib/platform/bookings/days";
import { consentNames, consentState, type ConsentState, consentStates } from "@/lib/platform/models/consent-words";
import { listConsents } from "@/lib/platform/models/consents";
import { loadModel } from "../load";

export const metadata = { title: "Image permissions" };
const tones: Record<ConsentState, "plain" | "good" | "warn" | "bad"> = { waiting: "warn", yes: "good", later: "warn", no: "bad", ended: "bad", over: "plain" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { member: { org }, model } = await loadModel(params, "money");
  const consents = await listConsents(org.id, model.id);
  const today = todayIn(org.timezone);
  const path = `${org.handle}/models/${model.id}`;
  const when = new Intl.DateTimeFormat("en-GB", { timeZone: org.timezone, day: "numeric", month: "short", year: "numeric" });
  return (
    <>
      <PageHead title="Image permissions" note={model.name}><ButtonLink look="quiet" href={`/studio/${path}`}>Back to {model.name}</ButtonLink></PageHead>
      <p className="mb-6 max-w-[68ch] text-soft">Ask before anyone makes a digital copy of {model.name}, or uses AI on their pictures. They answer on their own private page, and can take a yes back later. Only “Agreed” means it can be done today. This is a record, not legal advice{model.minor ? ", and they’re under 18, so check who has to agree for them" : ""}.</p>
      <div className="grid gap-5">
        {consents.length ? (
          <ul className="grid gap-5">
            {consents.map((consent) => {
              const state = consentState(consent, today);
              return (
                <li key={consent.id}>
                  <Card title={consentNames[consent.kind]}>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><Badge tone={tones[state]}>{consentStates[state]}</Badge><span className="font-semibold">{datesText(consent.from_on, consent.until)}</span>{!consent.answer && <DropConsent path={path} id={consent.id} />}</div>
                    <dl className="mt-3 grid gap-x-5 gap-y-2 sm:grid-cols-[110px_1fr]">
                      {[["Who", consent.who], ["What for", consent.what], ["Pay", consent.pay], ["Their note", consent.note]].filter(([, value]) => value).map(([name, value]) => <div key={name} className="contents"><dt className="text-soft">{name}</dt><dd className="wrap-anywhere whitespace-pre-line">{value}</dd></div>)}
                    </dl>
                    <p className="mt-3 text-sm text-soft">Asked by {consent.asked_by} on {when.format(consent.asked_at)}{consent.answered_at && `. Answered on ${when.format(consent.answered_at)}`}{consent.ended_at && `. Taken back on ${when.format(consent.ended_at)}`}.</p>
                  </Card>
                </li>
              );
            })}
          </ul>
        ) : <Empty><p>Nothing asked yet.</p></Empty>}
        {model.status !== "archived" && <Card title="Ask for something"><ConsentForm path={path} today={today} suggested={addDays(today, 365)} /></Card>}
      </div>
    </>
  );
}
