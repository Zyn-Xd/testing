import type { Metadata } from "next";
import Link from "next/link";
import { NewsEditor } from "@/components/studio/site/news";
import { todayIn } from "@/lib/platform/bookings/days";
import { orMissing } from "@/lib/platform/bookings/missing";
import { pageMember } from "@/lib/platform/session";
import { findDraft, listImages } from "@/lib/platform/site/data";
import { getPost } from "@/lib/platform/site/posts";

export const metadata: Metadata = { title: "Write news" };

export default async function Page({ params }: { params: Promise<{ org: string; post: string }> }) {
  const { org: handle, post: id } = await params;
  const { org } = await pageMember(handle, "manage");
  const [post, draft, images] = await Promise.all([orMissing(getPost(org.id, id)), findDraft(org.id), listImages(org.id)]);
  return (
    <>
      <p className="mb-4"><Link href={`/studio/${org.handle}/site/news`} className="font-semibold underline underline-offset-4">All news</Link></p>
      <NewsEditor key={post.id} handle={org.handle} start={post} images={images} french={draft?.site.settings.french ?? false} today={todayIn(org.timezone)} />
    </>
  );
}
