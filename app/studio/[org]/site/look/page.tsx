import { redirect } from "next/navigation";
import { PhotoLibrary } from "@/components/studio/site/image-picker";
import { LookForm } from "@/components/studio/site/look-form";
import { pageMember } from "@/lib/platform/session";
import { findDraft, listImages } from "@/lib/platform/site/data";

export const metadata = { title: "Website look" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "manage");
  const [draft, images] = await Promise.all([findDraft(org.id), listImages(org.id)]);
  if (!draft) redirect(`/studio/${org.handle}/site`);
  return <PhotoLibrary handle={org.handle} start={images}><LookForm handle={org.handle} start={draft.site.settings} revision={draft.site.revision} /></PhotoLibrary>;
}
