import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Writer } from "@/components/studio/messages/writer";
import { ButtonLink, PageHead } from "@/components/studio/ui";
import { todayIn } from "@/lib/platform/bookings/days";
import { orMissing } from "@/lib/platform/bookings/missing";
import { listTemplates } from "@/lib/platform/messages/templates";
import { subjects } from "@/lib/platform/messages/words";
import { writingAbout } from "@/lib/platform/messages/writing";
import { pageMember } from "@/lib/platform/session";
import { reachable } from "@/lib/platform/talks/agency";

export const metadata: Metadata = { title: "Write a message" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Opened as ?job=, ?model= or ?client= with the record's id. */
export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org, "write");
  const asked = await searchParams;
  const about = subjects.find((name) => typeof asked[name] === "string");
  if (!about) notFound();
  const { org } = member;
  const [writing, templates, { models, clients }] = await Promise.all([orMissing(writingAbout(member, about, asked[about] as string)), listTemplates(org.id, about), reachable(org.id)]);
  return (
    <>
      <p className="mb-3"><Link href={`/studio/${org.handle}/${writing.back}`} className="font-semibold underline underline-offset-4">{writing.title}</Link></p>
      <PageHead title="Write a message"><ButtonLink look="quiet" href={`/studio/${org.handle}/messages`}>Templates</ButtonLink></PageHead>
      <Writer handle={org.handle} today={todayIn(org.timezone)} writing={writing} templates={templates} inAccount={[...models.map(({ id }) => `model:${id}`), ...clients.map(({ id }) => `client:${id}`)]} />
    </>
  );
}
