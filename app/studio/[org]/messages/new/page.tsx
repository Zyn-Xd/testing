import type { Metadata } from "next";
import { TemplateForm } from "@/components/studio/messages/template-form";
import { PageHead } from "@/components/studio/ui";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Add a template" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "write");
  return <><PageHead title="Add a template" /><TemplateForm handle={org.handle} /></>;
}
