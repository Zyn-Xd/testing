import { MarkNewsRead, NewsActions, NewsForm } from "@/components/studio/team/news";
import { Pages } from "@/components/studio/team/pages";
import { Badge, Card, Empty, PageHead } from "@/components/studio/ui";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { pageNumber } from "@/lib/platform/team/history";
import { listNews, NEWS_A_PAGE } from "@/lib/platform/team/news";
import { whenText } from "@/lib/platform/team/time";

export const metadata = { title: "Announcements" };

type Props = { params: Promise<{ org: string }>; searchParams: Promise<{ page?: string | string[] }> };

export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org);
  const { org, role } = member;
  const page = pageNumber((await searchParams).page);
  const { news, total } = await listNews(member, page);
  const runs = can(role, "manage");
  return (
    <>
      <PageHead title="Announcements" />
      {news.some((item) => item.unread) && <MarkNewsRead handle={org.handle} />}
      {runs && <Card title="Tell everyone something" className="mb-8"><NewsForm handle={org.handle} /></Card>}
      {!news.length && <Empty><p>{runs ? "Nothing here yet. Post the first announcement above." : "Nothing here yet. Announcements from your team will show up here."}</p></Empty>}
      <ul className="grid gap-4">
        {news.map((item) => (
          <li key={item.id} className="rounded-[28px] bg-card p-6">
            <article>
              <h2 className="text-3xl [overflow-wrap:anywhere]">{item.title}</h2>
              <p className="mt-1 text-soft">{item.name ?? "Someone who left"}, {whenText(item.created_at, org.timezone)}{item.edited_at && `, changed ${whenText(item.edited_at, org.timezone)}`} {item.unread ? <Badge tone="warn">New</Badge> : null}</p>
              <p className="my-4 whitespace-pre-wrap [overflow-wrap:anywhere]">{item.body}</p>
              {runs && <NewsActions handle={org.handle} id={item.id} title={item.title} body={item.body} />}
            </article>
          </li>
        ))}
      </ul>
      <Pages page={page} total={total} size={NEWS_A_PAGE} address={(n) => `/studio/${org.handle}/team/news?page=${n}`} />
    </>
  );
}
