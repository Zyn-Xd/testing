import type { Metadata } from "next";
import { ItineraryLinks } from "@/components/me/itinerary-links";
import { Castings, Consents, Jobs, Memos, Plans } from "@/components/me/work";
import { OwnDates } from "@/components/studio/models/own-dates";
import { ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { pageModel } from "@/lib/platform/me/visit";
import { loadOwnWork } from "@/lib/platform/models/own-page";

export const metadata: Metadata = { title: "Work" };

export default async function Page({ params }: { params: Promise<{ model: string }> }) {
  const visit = await pageModel((await params).model);
  const work = await loadOwnWork(visit);
  const all = { path: `studio/me/${visit.model_id}`, work };
  return (
    <>
      <PageHead title="Work" note={`What’s coming up with ${visit.org}`}><ButtonLink href={`/me/${visit.model_id}/work/past`} look="quiet">Earlier work</ButtonLink></PageHead>
      <div className="grid gap-5">
        <Memos {...all} />
        <Jobs {...all} />
        <ItineraryLinks base={`/me/${visit.model_id}`} jobs={work.jobs} />
        <Castings {...all} />
        <Consents {...all} />
        <Plans work={work} />
        <Card title="Dates you can’t work"><OwnDates path={all.path} dates={work.dates} today={work.today} /></Card>
      </div>
    </>
  );
}
