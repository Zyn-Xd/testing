import Link from "next/link";
import { Press } from "@/components/studio/save-form";
import { Thread } from "@/components/studio/talks/thread";
import { Badge, ButtonLink, PageHead } from "@/components/studio/ui";
import { orMissing } from "@/lib/platform/bookings/missing";
import { pageMember } from "@/lib/platform/session";
import { getTalk } from "@/lib/platform/talks/agency";
import { linesOf, TAKE_BACK } from "@/lib/platform/talks/lines";

export const metadata = { title: "Conversation" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const member = await pageMember(handle, "write");
  const { org, user } = member;
  const talk = await orMissing(getTalk(member, id));
  const { lines, more } = await linesOf(org.id, id);
  const base = `/studio/${org.handle}`;
  const path = `${org.handle}/inbox/${id}`;
  const link = "font-semibold wrap-anywhere underline underline-offset-4";
  return (
    <div className="max-w-[860px]">
      <PageHead title={talk.subject}><ButtonLink href={`${base}/inbox`} look="quiet">Inbox</ButtonLink></PageHead>
      <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-1">
        <span>With <Link href={talk.model_id ? `${base}/models/${talk.model_id}` : `${base}/clients/${talk.client_id}`} className={link}>{talk.name}</Link></span>
        {talk.job_id && <span>About <Link href={`${base}/bookings/${talk.job_id}`} className={link}>{talk.job}</Link></span>}
        {talk.money === 1 && <Badge>Only people who see fees</Badge>}{talk.closed_at !== null && <Badge>Put away</Badge>}
        <Press path={path} method="PUT" body={{ closed: talk.closed_at === null }}>{talk.closed_at === null ? "Put away" : "Bring back"}</Press>
      </div>
      <Thread path={path} lines={lines} more={more} side="agency" me={user.id} timezone={org.timezone} unread={talk.unread === 1} takeBackFrom={Date.now() - TAKE_BACK} />
      {talk.last_side === "agency" && <p className="mt-4 text-soft">{talk.readers ? `Read by ${talk.readers}.` : "Not read yet."}</p>}
    </div>
  );
}
