import Link from "next/link";
import { Pages, toPage } from "@/components/studio/pages";
import { Fold, Press, SaveForm } from "@/components/studio/save-form";
import { Badge, ButtonLink, Card, Empty, Input, PageHead } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { lengthText, worked } from "@/lib/platform/bookings/hours";
import { pageMember } from "@/lib/platform/session";
import { listSentHours, SENT_A_PAGE, type SentRow } from "@/lib/platform/shoots/sent-hours";
import { whenText } from "@/lib/platform/team/time";

export const metadata = { title: "Hours sent by models" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<{ page?: string | string[] }> };
const link = "font-semibold wrap-anywhere underline underline-offset-4";

export default async function Page({ params, searchParams }: Props) {
  const { org } = await pageMember((await params).org, "write");
  const asked = Number((await searchParams).page);
  const page = Number.isSafeInteger(asked) && asked > 0 && asked < 10_000 ? asked : 1;
  const { waiting, more, answered } = await listSentHours(org.id, page);
  const base = `/studio/${org.handle}`;
  const where = (row: SentRow) => <><Link href={`${base}/models/${row.model_id}`} className={link}>{row.model}</Link>, <Link href={`${base}/bookings/${row.job_id}/hours`} className={link}>{row.job}</Link>{`, ${shortDay(row.day)}`}</>;
  return (
    <>
      <PageHead title="Hours sent by models" note="From their accounts. They count once you agree to them."><ButtonLink href={`${base}/bookings`} look="quiet">All bookings</ButtonLink></PageHead>
      <div className="grid gap-5">
        {waiting.length ? (
          <Card title="To answer">
            <ul className="grid gap-6">
              {waiting.map((row) => {
                const about = `${row.model}, ${shortDay(row.day)}`;
                const path = `${org.handle}/bookings/sent-hours/${row.id}`;
                return (
                  <li key={row.id} className="border-t border-line pt-5 first:border-0 first:pt-0">
                    <h3 className="text-lg wrap-anywhere">{where(row)}</h3>
                    <p className="mt-1 text-xl font-semibold tabular-nums">{`${row.starts} to ${row.ends}`}</p>
                    <p>{`${lengthText(row.break_minutes)} break, ${lengthText(worked(row))} worked`}</p>
                    {row.note && <p className="wrap-anywhere">{`They wrote: ${row.note}`}</p>}
                    <p className="text-sm text-soft">{`Sent ${whenText(row.created_at, org.timezone)}${row.sent_by ? ` by ${row.sent_by}` : ""}`}</p>
                    {row.noted && <p className="mt-2 font-semibold text-error">{`The booking already has ${row.noted} for this day. Take that off first, or turn these down.`}</p>}
                    {!row.on_it && <p className="mt-2 font-semibold text-error">They aren’t on this booking any more, so these can only be turned down.</p>}
                    <div className="mt-1 flex flex-wrap items-start gap-x-4">
                      {!row.noted && row.on_it === 1 && <Press path={path} method="PUT" body={{ answer: "yes" }} about={about}>Agree and put them on the booking</Press>}
                      <Fold title="Turn down">
                        <SaveForm path={path} method="PUT" button="Turn down" className="grid gap-3 sm:min-w-[380px]">
                          <input type="hidden" name="answer" value="no" />
                          <Input label="What to tell them" name="reply" required maxLength={300} />
                        </SaveForm>
                      </Fold>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        ) : <Empty><p>{page > 1 ? "There’s nothing on this page." : "Nothing waiting. When a model sends their hours for a job from their account, they show here."}</p></Empty>}
        <Pages page={page} more={more} to={toPage(`${base}/bookings/hours`)} label={`Pages of ${SENT_A_PAGE}`} />
        {answered.length > 0 && page === 1 && (
          <Card title="Answered lately">
            <ul className="grid gap-3">{answered.map((row) => <li key={row.id} className="wrap-anywhere">{where(row)}{`, ${row.starts} to ${row.ends} `}<Badge tone={row.state === "agreed" ? "good" : "plain"}>{row.state === "agreed" ? "Agreed" : "Turned down"}</Badge>{row.reply && <span className="block text-soft">{`You said: ${row.reply}`}</span>}</li>)}</ul>
          </Card>
        )}
      </div>
    </>
  );
}
