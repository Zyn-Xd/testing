import Link from "next/link";
import { notFound } from "next/navigation";
import { linesOf, TAKE_BACK } from "@/lib/platform/talks/lines";
import { ownTalk, ownTalks, type Party } from "@/lib/platform/talks/own";
import { whenText } from "@/lib/platform/team/time";
import { Refuse } from "@/lib/server/http";
import { Fold, SaveForm } from "../save-form";
import { Area, Badge, ButtonLink, Card, Input, PageHead } from "../ui";
import { Thread } from "./thread";

/** The conversations of a model or a client with their agency, in their own account. */
export async function OwnTalks({ party }: { party: Party }) {
  const talks = await ownTalks(party);
  const { org, base, api, kind, name } = party;
  const form = (
    <SaveForm path={`${api}/messages`} button="Send" className="grid gap-4" then={`${base}/messages/:id`}>
      <Input label="Subject" name="subject" required maxLength={150} />
      <Area label="Message" name="body" required rows={5} maxLength={5000} />
      {party.money === 1 && <label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" name="money" className="size-5 flex-none accent-ink" />{`Only for people at ${org} who deal with money`}</label>}
    </SaveForm>
  );
  return (
    <>
      <PageHead title="Messages" note={`Between you and ${org}. Everyone with an account for ${name} sees them.`} />
      <div className="grid gap-5">
        {talks.length > 0 && (
          <Card title="Your messages">
            <ul>
              {talks.map((talk) => (
                <li key={talk.id} className="border-t border-line py-3 first:border-0 first:pt-0">
                  <span className="flex flex-wrap items-center gap-x-3"><Link href={`${base}/messages/${talk.id}`} className="font-semibold wrap-anywhere underline underline-offset-4">{talk.subject}</Link>{talk.unread === 1 && <Badge tone="good">New</Badge>}<span className="text-sm text-soft">{whenText(talk.last_at, party.timezone)}</span></span>
                  <span className="line-clamp-2 wrap-anywhere text-soft">{talk.last_side === "them" ? `You: ${talk.said}` : talk.said}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
        <Card title={talks.length ? undefined : `Write to ${org}`}>
          {talks.length ? <Fold title="Write a new message">{form}</Fold> : <><p className="mb-4 text-soft">{kind === "model" ? "Ask about a job, a date or your pay. For anything urgent, call them." : "Ask about a booking or an invoice. For anything urgent, call them."}</p>{form}</>}
        </Card>
      </div>
    </>
  );
}

export async function OwnTalkPage({ party, id }: { party: Party; id: string }) {
  const talk = await ownTalk(party, id).catch((error: unknown) => {
    if (error instanceof Refuse) return null;
    throw error;
  });
  if (!talk) notFound();
  const { lines, more } = await linesOf(party.orgId, talk.id);
  return (
    <>
      <PageHead title={talk.subject} note={talk.money ? `With ${party.org}, about money` : `With ${party.org}`}><ButtonLink href={`${party.base}/messages`} look="quiet">All messages</ButtonLink></PageHead>
      <Thread path={`${party.api}/messages/${talk.id}`} lines={lines} more={more} side="them" me={party.user.id} timezone={party.timezone} unread={talk.unread === 1} takeBackFrom={Date.now() - TAKE_BACK} />
    </>
  );
}
