import type { Metadata } from "next";
import Link from "next/link";
import { AddStarters } from "@/components/studio/messages/template-form";
import { ButtonLink, Empty, PageHead, Table } from "@/components/studio/ui";
import { listTemplates } from "@/lib/platform/messages/templates";
import { subjectNames } from "@/lib/platform/messages/words";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Message templates" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "write");
  const templates = await listTemplates(org.id);
  const base = `/studio/${org.handle}/messages`;
  return (
    <>
      <PageHead title="Message templates" note="Use one from a booking, a model or a client with “Write a message”."><ButtonLink look="red" href={`${base}/new`}>Add a template</ButtonLink></PageHead>
      {templates.length ? (
        <Table label="Message templates" head={["Name", "About", "Subject"]}>
          {templates.map((t) => <tr key={t.id}><td><Link href={`${base}/${t.id}`} className="font-semibold underline underline-offset-4">{t.name}</Link></td><td className="whitespace-nowrap">{subjectNames[t.about]}</td><td className="wrap-anywhere">{t.subject}</td></tr>)}
        </Table>
      ) : <Empty><p className="mb-4">No templates yet. Write the messages you send most often once, and fill them in with one choice.</p><AddStarters handle={org.handle} /></Empty>}
    </>
  );
}
