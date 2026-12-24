import Link from "next/link";
import { SaveForm } from "@/components/studio/save-form";
import { Ticks } from "@/components/studio/ticks";
import { Area, ButtonLink, Card, Empty, Input, PageHead } from "@/components/studio/ui";
import { orMissing } from "@/lib/platform/bookings/missing";
import { getCore } from "@/lib/platform/core";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { reachable } from "@/lib/platform/talks/agency";

export const metadata = { title: "Write a message" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Opened as it is, or with ?model=, ?client= or ?job= to have people chosen already. */
export default async function Page({ params, searchParams }: Props) {
  const { org, role } = await pageMember((await params).org, "write");
  const query = await searchParams;
  const one = (name: string) => (typeof query[name] === "string" ? (query[name] as string) : "");
  const job = one("job") ? await orMissing(getCore("jobs", org.id, one("job"))) : null;
  const { models, clients } = await reachable(org.id, job?.id);
  const base = `/studio/${org.handle}`;
  const options = (people: typeof models) => people.map(({ id, name }) => ({ value: id, name }));
  return (
    <>
      <PageHead title="Write a message" note={job ? `About ${job.title}` : "It shows in their account. Nothing goes out by email."}><ButtonLink href={job ? `${base}/bookings/${job.id}` : `${base}/inbox`} look="quiet">{job ? "Back to the booking" : "Inbox"}</ButtonLink></PageHead>
      {models.length + clients.length ? (
        <Card className="max-w-[760px]">
          <SaveForm path={`${org.handle}/inbox`} button="Send" className="grid gap-4" lists={["models", "clients"]} then={`${base}/inbox?view=open`}>
            {job && <input type="hidden" name="job_id" value={job.id} />}
            {models.length > 0 && <Ticks legend="Models" name="models" options={options(models)} on={job ? models.map(({ id }) => id) : [one("model")]} none="" />}
            {clients.length > 0 && <Ticks legend="Clients" name="clients" options={options(clients)} on={[one("client")]} none="" />}
            <p className="text-soft">Each gets it on their own. They don’t see who else you wrote to.</p>
            <Input label="Subject" name="subject" required maxLength={150} defaultValue={job?.title} />
            <Area label="Message" name="body" required rows={8} maxLength={5000} />
            {can(role, "money") && <label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" name="money" className="size-5 flex-none accent-ink" />It’s about money, so only people who see fees can read it</label>}
          </SaveForm>
        </Card>
      ) : <Empty><p>{job ? "Nobody on this booking has an account yet." : "Nobody has an account yet."} Invite <Link href={`${base}/models/accounts`} className="underline underline-offset-4">models</Link> or <Link href={`${base}/clients`} className="underline underline-offset-4">clients</Link> from their own pages, then write to them here.</p></Empty>}
    </>
  );
}
