import { redirect } from "next/navigation";
import { LookForm } from "@/components/studio/site/look-form";
import { pageMember } from "@/lib/platform/session";
import { findDraft } from "@/lib/platform/site/data";

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "manage");
  const draft = await findDraft(org.id);
  if (!draft) redirect(`/studio/${org.handle}/site`);
  return <LookForm handle={org.handle} start={draft.site.settings} revision={draft.site.revision} />;
}
