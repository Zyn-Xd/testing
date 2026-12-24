import type { Metadata } from "next";
import { Fold, Press, SaveForm } from "@/components/studio/save-form";
import { Badge, Card, Empty, Input, PageHead } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { lengthText, worked } from "@/lib/platform/bookings/hours";
import { pageModel } from "@/lib/platform/me/visit";
import type { OwnDay } from "@/lib/platform/shoots/own-days";
import { ownHours, SEND_WITHIN } from "@/lib/platform/shoots/sent-hours";

export const metadata: Metadata = { title: "Hours" };

type Times = NonNullable<OwnDay["noted"]>;
const said = (line: Times) => `${line.starts} to ${line.ends}, ${lengthText(line.break_minutes)} break, ${lengthText(worked(line))} worked`;

export default async function Page({ params }: { params: Promise<{ model: string }> }) {
  const visit = await pageModel((await params).model);
  const days = await ownHours(visit);
  const path = `me/${visit.model_id}/hours`;
  const open = days.filter((d) => !d.noted && d.sent?.state !== "waiting" && d.sent?.state !== "saving");
  const waiting = days.filter((d) => !d.noted && (d.sent?.state === "waiting" || d.sent?.state === "saving"));
  const noted = days.filter((d) => d.noted);
  const form = (d: OwnDay) => (
    <SaveForm key={d.sent?.id ?? "new"} path={path} numbers={["break_minutes"]} button={d.sent?.state === "waiting" ? "Send these instead" : "Send hours"} className="grid gap-4 sm:grid-cols-3">
      <input type="hidden" name="job" value={d.job_id} /><input type="hidden" name="day" value={d.day} />
      <Input label="Started" name="starts" type="time" required defaultValue={d.sent?.starts} />
      <Input label="Finished" name="ends" type="time" required defaultValue={d.sent?.ends} />
      <Input label="Break, in minutes" name="break_minutes" type="number" min={0} max={600} required defaultValue={d.sent?.break_minutes ?? 60} />
      <Input label="A note (optional)" name="note" maxLength={300} defaultValue={d.sent?.note} className="sm:col-span-3" />
    </SaveForm>
  );
  const head = (d: OwnDay) => <h3 className="text-xl wrap-anywhere">{`${d.title}, ${shortDay(d.day)}`}</h3>;
  const item = "border-t border-line pt-5 first:border-0 first:pt-0";
  return (
    <>
      <PageHead title="Hours" note={`When you started and finished, for ${visit.org} to agree`} />
      <div className="grid gap-5">
        {days.length === 0 && <Empty><p>{`Nothing to send yet. Each day of a confirmed job shows here once it has come, for ${SEND_WITHIN} days.`}</p></Empty>}
        {open.length > 0 && (
          <Card title="Days to send">
            <p className="mb-5 text-soft">A finish before the start counts as the next morning.</p>
            <ul className="grid gap-6">
              {open.map((d, i) => (
                <li key={d.job_id + d.day} className={item}>
                  {head(d)}
                  {d.sent && <p className="mt-1 mb-3 wrap-anywhere">{`${visit.org} turned down ${d.sent.starts} to ${d.sent.ends}. They said: ${d.sent.reply}`}</p>}
                  {i === 0 || d.sent ? <div className="mt-3">{form(d)}</div> : <Fold title="Send hours">{form(d)}</Fold>}
                </li>
              ))}
            </ul>
          </Card>
        )}
        {waiting.length > 0 && (
          <Card title="Waiting for an answer">
            <ul className="grid gap-5">
              {waiting.map((d) => (
                <li key={d.job_id + d.day} className={item}>
                  {head(d)}
                  <p className="wrap-anywhere">{[said(d.sent!), d.sent!.note].filter(Boolean).join(". ")}</p>
                  <div className="flex flex-wrap items-start gap-x-4"><Fold title="Change them">{form(d)}</Fold><Press path={`${path}/${d.sent!.id}`} ask="Take back these hours?" about={`${d.title}, ${shortDay(d.day)}`}>Take back</Press></div>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {noted.length > 0 && (
          <Card title="On the booking">
            <p className="mb-4 text-soft">{`These are the hours ${visit.org} has for you. Write to them if something is wrong.`}</p>
            <ul className="grid gap-3">{noted.map((d) => <li key={d.job_id + d.day} className="wrap-anywhere"><b className="font-semibold">{`${d.title}, ${shortDay(d.day)}`}</b> <Badge tone="good">Noted</Badge><span className="block text-soft">{said(d.noted!)}</span></li>)}</ul>
          </Card>
        )}
      </div>
    </>
  );
}
