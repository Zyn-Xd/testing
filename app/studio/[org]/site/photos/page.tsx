import { Photos } from "@/components/studio/site/photos";
import { pageMember } from "@/lib/platform/session";
import { findDraft, listImages } from "@/lib/platform/site/data";

export const metadata = { title: "Website photos" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "manage");
  const [draft, images] = await Promise.all([findDraft(org.id), listImages(org.id)]);
  return <Photos handle={org.handle} images={images} french={draft?.site.settings.french ?? false} />;
}
