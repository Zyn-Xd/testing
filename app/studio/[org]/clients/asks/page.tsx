import Link from "next/link";
import { Fold, Press, SaveForm } from "@/components/studio/save-form";
import { Area, Badge, ButtonLink, Card, Empty, PageHead, TextLink } from "@/components/studio/ui";
import { datesText } from "@/lib/platform/bookings/days";
import { askKinds, askStates, askTones } from "@/lib/platform/client-area/ask-words";
import { type Ask, listAsks } from "@/lib/platform/clients/asks";
import { pageMember } from "@/lib/platform/session";
import { whenText } from "@/lib/platform/team/time";

export const metadata = { title: "Asked by clients" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org, "write");
  const { client } = await searchParams;
  const only = typeof client === "string" ? client : "";
  const { waiting, settled } = await listAsks(member, only);
  const { org } = member;
  const base = `/studio/${org.handle}`;
  const facts = (one: Ask) => [
    ["Dates", datesText(one.starts_on, one.ends_on)], ["Place", one.place], ["Budget", one.budget], ["Picked from", one.set_name ?? ""], ["Said yes to", one.likes ?? ""], ["Details", one.details],
  ].filter(([, value]) => value);
  return (
    <>
      <PageHead title="Asked by clients" note="Sent from clients’ own accounts. No booking changes until you change it."><ButtonLink href={`${base}/clients`} look="quiet">All clients</ButtonLink></PageHead>
      {only && <p className="mb-4"><TextLink href={`${base}/clients/asks`}>Show every client</TextLink></p>}
      <div className="grid gap-5">
        {waiting.map((one) => (
          <Card key={one.id}>
            <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
              <div className="min-w-0"><h2 className="text-xl wrap-anywhere">{one.title}</h2><p className="wrap-anywhere text-soft">{one.asked_by} at <Link href={`${base}/clients/${one.client_id}`} className="underline underline-offset-4">{one.client}</Link>{`, ${whenText(one.created_at, org.timezone)}`}</p></div>
              <Badge tone={one.kind === "release" ? "plain" : "warn"}>{askKinds[one.kind]}</Badge>
            </div>
            <dl className="grid gap-2">{facts(one).map(([name, value]) => <div key={name} className="sm:grid sm:grid-cols-[130px_1fr]"><dt className="text-soft">{name}</dt><dd className="whitespace-pre-line wrap-anywhere">{value}</dd></div>)}</dl>
            <div className="mt-4 grid gap-1">
              {one.kind === "booking"
                ? <Press path={`${org.handle}/clients/asks/${one.id}`} method="POST" then={`${base}/bookings/:id`} about={one.title}>Make an enquiry from this</Press>
                : <p><TextLink href={`${base}/bookings/${one.job_id}`}>Open the booking</TextLink><span className="block text-soft">{one.kind === "confirm" ? "Confirm it there and the client sees that it’s agreed." : "Cancel it there and the client sees that it’s agreed."}</span></p>}
              <Fold title="Turn it down">
                <SaveForm path={`${org.handle}/clients/asks/${one.id}`} method="PUT" button="Turn down" className="grid gap-3"><Area label="What to tell them" name="reply" required maxLength={500} rows={2} /></SaveForm>
              </Fold>
            </div>
          </Card>
        ))}
        {!waiting.length && <Empty><p>Nothing waiting. When a client asks for a booking, or for held dates to be confirmed or let go, it shows here.</p></Empty>}
        {settled.length > 0 && (
          <Card title="Answered">
            <ul>
              {settled.map((one) => (
                <li key={one.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-3 first:border-0 first:pt-0">
                  <span className="min-w-0 flex-1 basis-[240px]">
                    {one.job_id ? <Link href={`${base}/bookings/${one.job_id}`} className="font-semibold wrap-anywhere underline underline-offset-4">{one.title}</Link> : <b className="font-semibold wrap-anywhere">{one.title}</b>}
                    <span className="block text-sm wrap-anywhere text-soft">{[askKinds[one.kind], one.client, one.budget && `budget ${one.budget}`].filter(Boolean).join(", ")}</span>
                    {one.reply && <span className="block wrap-anywhere">{`You said: ${one.reply}`}</span>}
                  </span>
                  <Badge tone={askTones[one.state]}>{askStates[one.state]}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}
