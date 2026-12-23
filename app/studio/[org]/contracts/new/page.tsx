import type { Metadata } from "next";
import { NewDocumentForm } from "@/components/studio/contracts/new-document-form";
import { TextLink } from "@/components/studio/contracts/parts";
import { Empty, PageHead } from "@/components/studio/ui";
import { templateChoices } from "@/lib/platform/contracts/templates";
import { listCore } from "@/lib/platform/core";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "New contract" };

export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const member = await pageMember((await params).org, "write");
  const query = await searchParams;
  const [templates, clients, models, jobs] = await Promise.all([templateChoices(member), listCore("clients", member.org.id), listCore("models", member.org.id), listCore("jobs", member.org.id)]);
  const base = `/studio/${member.org.handle}/contracts`;
  const chosen = (name: string) => { const value = query[name]; return typeof value === "string" ? value : ""; };
  const inUse = <T extends { id: string; name: string; status: string }>(rows: T[], keep: string) => rows.filter((r) => r.status !== "archived" || r.id === keep).map(({ id, name }) => ({ id, name }));
  return (
    <>
      <TextLink href={base}>All contracts</TextLink>
      <PageHead title="New contract" note="Pick who and what it’s for. We fill in what we know, and you can change everything before sending." />
      {templates.length ? (
        <NewDocumentForm handle={member.org.handle} templates={templates} clients={inUse(clients, chosen("client"))} models={inUse(models, chosen("model"))} jobs={jobs.filter((j) => j.status !== "cancelled" || j.id === chosen("job")).map(({ id, title }) => ({ id, name: title }))} chosen={{ template: chosen("template"), client: chosen("client"), model: chosen("model"), job: chosen("job") }} />
      ) : <Empty><p>You need a template first. <a href={`${base}/templates`} className="font-semibold underline">Add one of ours, or write your own</a>.</p></Empty>}
    </>
  );
}
