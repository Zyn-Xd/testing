import type { Metadata } from "next";
import { TemplateForm } from "@/components/studio/messages/template-form";
import { PageHead } from "@/components/studio/ui";
import { orMissing } from "@/lib/platform/bookings/missing";
import { getTemplate } from "@/lib/platform/messages/templates";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Change a template" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const { org } = await pageMember(handle, "write");
  const template = await orMissing(getTemplate(org.id, id));
  return <><PageHead title={template.name} /><TemplateForm handle={org.handle} template={template} /></>;
}
