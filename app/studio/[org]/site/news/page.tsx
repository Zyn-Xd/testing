import type { Metadata } from "next";
import Link from "next/link";
import { AddNews } from "@/components/studio/site/news";
import { Badge, Card, Empty, Table } from "@/components/studio/ui";
import { shortDay, todayIn } from "@/lib/platform/bookings/days";
import { pageMember } from "@/lib/platform/session";
import { findDraft } from "@/lib/platform/site/data";
import { postState } from "@/lib/platform/site/post-words";
import { listPosts } from "@/lib/platform/site/posts";

export const metadata: Metadata = { title: "Website news" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "manage");
  const [draft, posts] = await Promise.all([findDraft(org.id), listPosts(org.id)]);
  if (!draft) return <Empty><p>Start your website in the Pages tab first. Then you can write news for it.</p></Empty>;
  const today = todayIn(org.timezone);
  return (
    <div className="grid gap-5">
      <Card title="Write some news">
        <p className="mb-4 text-soft">Show finished work, new faces or changes at the agency. News has its own page on your website, and each piece can wait for a day you choose.</p>
        <AddNews handle={org.handle} />
      </Card>
      {!draft.site.live_version && posts.length > 0 && <p className="font-semibold">Your website isn’t published yet, so nobody can read these.</p>}
      {posts.length ? (
        <Table label="News" head={["Title", "Shows from", ""]}>
          {posts.map((post) => <tr key={post.id}><td className="wrap-anywhere"><Link href={`/studio/${org.handle}/site/news/${post.id}`} className="font-semibold underline underline-offset-4">{post.title.en}</Link></td><td className="whitespace-nowrap">{shortDay(post.publishOn)}</td><td><Badge tone={post.state === "draft" ? "plain" : post.publishOn > today ? "warn" : "good"}>{postState(post, today)}</Badge></td></tr>)}
        </Table>
      ) : <Empty><p>No news yet. The link to it appears on your website when the first piece is out.</p></Empty>}
    </div>
  );
}
