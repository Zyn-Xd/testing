import type { Metadata } from "next";
import Link from "next/link";
import { ApplicationCard, ApplyForms } from "@/components/studio/models/applications";
import { PageLinks } from "@/components/studio/castings/page-links";
import { Card, Empty, PageHead, tab } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { applicationStageNames, applicationStages } from "@/lib/platform/models/application-stages";
import { applicationStates, applySettings, listApplications, stageCounts } from "@/lib/platform/models/applications";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { loadLiveSite } from "@/lib/platform/site/public";
import { whenText } from "@/lib/platform/site/when";

export const metadata: Metadata = { title: "Applications" };
const names = { new: "New", accepted: "Accepted", declined: "Declined" };
const none = { new: "Nobody is waiting for an answer.", accepted: "People you accept show here, with a link to their model page.", declined: "Nobody yet." };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<{ show?: string | string[]; page?: string | string[]; stage?: string | string[] }> };

export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org, "write");
  const { org, role } = member;
  const query = await searchParams;
  const show = applicationStates.find((state) => state === query.show) ?? "new";
  const stage = show === "new" ? applicationStages.find((name) => name === query.stage) : undefined;
  const page = Math.min(250, Math.max(1, Math.trunc(Number(query.page)) || 1));
  const [settings, { applications, more }, site, counts] = await Promise.all([applySettings(org.id), listApplications(member, show, page, stage), loadLiveSite(org.handle), stageCounts(org.id)]);
  const base = `/studio/${org.handle}/models/applications`;
  return (
    <>
      <PageHead title="Applications" note="People who asked to join from your website." />
      <div className="grid gap-6">
        <Card title="The form on your website">
          <p>{!settings.open ? "The form is closed. Nobody can apply." : site ? <>The form is open at <Link href={`/m/${org.handle}/apply`} className="font-semibold underline underline-offset-4">/m/{org.handle}/apply</Link>, with a link at the foot of every page of your site.</> : "The form is open, but your website isn’t published yet, so nobody can see it."}</p>
          {can(role, "manage") ? <ApplyForms handle={org.handle} settings={settings} french={site?.doc.settings.french ?? false} /> : <p className="mt-2 text-soft">Owners and managers can change this.</p>}
        </Card>
        <nav aria-label="Which applications" className="flex flex-wrap gap-2">{applicationStates.map((state) => <Link key={state} href={state === "new" ? base : `${base}?show=${state}`} aria-current={state === show ? "page" : undefined} className={tab}>{names[state]}</Link>)}</nav>
        {show === "new" && (
          <nav aria-label="How far they’ve got" className="flex flex-wrap gap-2">
            <Link href={base} aria-current={stage === undefined ? "page" : undefined} className={tab}>All</Link>
            {applicationStages.map((name) => <Link key={name} href={`${base}?stage=${name}`} aria-current={stage === name ? "page" : undefined} className={tab}>{`${applicationStageNames[name]} (${counts[name]})`}</Link>)}
          </nav>
        )}
        {applications.length ? <ul className="grid gap-4">{applications.map((a) => <ApplicationCard key={a.id} handle={org.handle} application={a} received={whenText(a.created_at, org.timezone)} born={shortDay(a.born_on)} />)}</ul> : <Empty><p>{none[show]}</p></Empty>}
        <PageLinks path={base} query={{ show, ...(stage !== undefined && { stage }) }} page={page} more={more} />
      </div>
    </>
  );
}
