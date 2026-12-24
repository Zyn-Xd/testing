import Link from "next/link";
import { Pages, toPage } from "@/components/studio/pages";
import { Badge, Button, ButtonLink, Card, Empty, Input, PageHead, tab } from "@/components/studio/ui";
import { pageMember } from "@/lib/platform/session";
import { listTalks, type TalkView, talkViews } from "@/lib/platform/talks/agency";
import { whenText } from "@/lib/platform/team/time";

export const metadata = { title: "Inbox" };
const names: Record<TalkView, string> = { waiting: "To answer", open: "All open", closed: "Put away" };
const nothing: Record<TalkView, string> = { waiting: "Nothing to answer.", open: "No conversations yet. Models and clients with an account can write to you, and you can write to them.", closed: "Nothing put away." };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org, "write");
  const { org } = member;
  const query = await searchParams;
  const view = talkViews.find((one) => one === query.view) ?? "waiting";
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const page = Math.min(1000, Math.max(1, Math.floor(Number(query.page)) || 1));
  const { rows, more, counts } = await listTalks(member, view, search, page);
  const base = `/studio/${org.handle}/inbox`;
  return (
    <>
      <PageHead title="Inbox" note="Messages with models and clients who have an account"><ButtonLink href={`${base}/new`} look="red">Write a message</ButtonLink><ButtonLink href={`/studio/${org.handle}/messages`} look="quiet">Templates</ButtonLink></PageHead>
      <nav aria-label="Which messages" className="mb-4 flex flex-wrap gap-1">
        {talkViews.map((one) => <Link key={one} href={`${base}?view=${one}`} aria-current={one === view ? "page" : undefined} className={tab}>{`${names[one]} (${counts[one]})`}</Link>)}
      </nav>
      <form className="mb-5 flex flex-wrap items-end gap-3"><input type="hidden" name="view" value={view} /><Input label="Search by name or subject" name="q" type="search" defaultValue={search} maxLength={100} /><Button type="submit" look="quiet">Search</Button></form>
      {rows.length ? (
        <Card>
          <ul>
            {rows.map((talk) => (
              <li key={talk.id} className="border-t border-line py-3.5 first:border-0 first:pt-0 last:pb-0">
                <span className="flex flex-wrap items-center gap-x-3">
                  <Link href={`${base}/${talk.id}`} className="wrap-anywhere underline underline-offset-4"><b className="font-semibold">{talk.name}</b>{`: ${talk.subject}`}</Link>
                  {talk.unread === 1 && <Badge tone="good">New</Badge>}{talk.money === 1 && <Badge>Money</Badge>}
                  <span className="text-sm text-soft">{whenText(talk.last_at, org.timezone)}</span>
                </span>
                <span className="line-clamp-2 wrap-anywhere text-soft">{talk.last_side === "agency" ? `You: ${talk.said}` : talk.said}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : <Empty><p>{search ? "Nothing matches that." : nothing[view]}</p></Empty>}
      <Pages page={page} more={more} to={toPage(base, { view, q: search })} />
    </>
  );
}
