import Link from "next/link";
import { MessageCard } from "@/components/studio/site/messages";
import { Empty, tab } from "@/components/studio/ui";
import { dayName } from "@/lib/format";
import { listCore } from "@/lib/platform/core";
import { pageMember } from "@/lib/platform/session";
import { listMessages } from "@/lib/platform/site/messages";
import { whenText } from "@/lib/platform/site/when";

export const metadata = { title: "Website messages" };

type Props = { params: Promise<{ org: string }>; searchParams: Promise<{ show?: string | string[]; page?: string | string[] }> };
export default async function Page({ params, searchParams }: Props) {
  const { org } = await pageMember((await params).org, "manage");
  const query = await searchParams;
  const status = query.show === "done" ? "done" : "open";
  const page = Math.min(250, Math.max(1, Math.trunc(Number(query.page)) || 1));
  const [{ messages, more }, clients] = await Promise.all([listMessages(org.id, status, page), listCore("clients", org.id)]);
  const choices = clients.filter((c) => c.status === "active").map(({ id, name, email }) => ({ id, name, email }));
  const base = `/studio/${org.handle}/site/messages`;
  return (
    <div className="grid gap-5">
      <nav aria-label="Which messages" className="flex gap-6">
        <Link href={base} aria-current={status === "open" ? "page" : undefined} className={tab}>Open</Link>
        <Link href={`${base}?show=done`} aria-current={status === "done" ? "page" : undefined} className={tab}>Done</Link>
      </nav>
      {messages.length ? (
        <ul className="grid gap-4">{messages.map((m) => <MessageCard key={m.id} handle={org.handle} message={m} received={whenText(m.created_at, org.timezone)} day={m.day && dayName(m.day)} clients={choices} />)}</ul>
      ) : (
        <Empty><p>{status === "done" ? "Nothing here yet. Messages you mark as done move here." : "No open messages. They arrive here from the contact form on your website."}</p></Empty>
      )}
      {(page > 1 || more) && (
        <nav aria-label="Pages of messages" className="flex gap-6">
          {page > 1 && <Link href={`${base}?show=${status}&page=${page - 1}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Newer</Link>}
          {more && <Link href={`${base}?show=${status}&page=${page + 1}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Older</Link>}
        </nav>
      )}
    </div>
  );
}
