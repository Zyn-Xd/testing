import Link from "next/link";
import { AppointmentFields } from "@/components/studio/appointments/fields";
import { Pick } from "@/components/studio/pick";
import { PrintButton } from "@/components/studio/print-button";
import { Fold, Press, SaveForm } from "@/components/studio/save-form";
import { Ticks } from "@/components/studio/ticks";
import { Badge, Button, Card, Empty, PageHead, tab } from "@/components/studio/ui";
import { dayName, isDay } from "@/lib/format";
import { listAppointments, WEEK } from "@/lib/platform/appointments/appointments";
import { clashes, kindNames, resultNames } from "@/lib/platform/appointments/clashes";
import { addDays, datesText, todayIn } from "@/lib/platform/bookings/days";
import { listCore } from "@/lib/platform/core";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Appointments" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org);
  const { org, role } = member;
  const asked = await searchParams;
  const today = todayIn(org.timezone);
  const from = isDay(asked.from) && asked.from > "1970-02" && asked.from < "9990" ? asked.from : today;
  const canWrite = can(role, "write");
  const [everyone, clients] = await Promise.all([listCore("models", org.id), canWrite ? listCore("clients", org.id) : []]);
  const model = everyone.find(({ id }) => id === asked.model);
  const { appointments, taken } = await listAppointments(member, from, model?.id);
  const base = `/studio/${org.handle}/appointments`;
  const step = (day: string) => `${base}?${new URLSearchParams({ from: day, ...(model && { model: model.id }) })}`;
  const clientChoices = clients.filter(({ status }) => status === "active").map(({ id, name }) => ({ value: id, name }));
  const days = Array.from({ length: WEEK }, (_, i) => addDays(from, i));
  return (
    <>
      <PageHead title="Appointments" note="Go-sees, fittings and meetings. Models see their own on their private page.">{appointments.length > 0 && <PrintButton quiet />}</PageHead>
      <form className="mb-5 flex flex-wrap items-end gap-3 print:hidden"><input type="hidden" name="from" value={from} /><Pick label="Model" name="model" defaultValue={model?.id ?? ""} empty="Everyone" options={everyone.filter(({ status }) => status !== "archived")} /><Button type="submit" small look="quiet">Show</Button></form>
      <nav aria-label="Weeks" className="mb-4 flex flex-wrap items-center gap-1"><h2 className="mr-auto text-3xl">{model && `${model.name}, `}{datesText(from, days[WEEK - 1])}</h2><span className="flex gap-1 print:hidden"><Link href={step(addDays(from, -WEEK))} className={tab}>Earlier</Link><Link href={step(today)} className={tab}>Today</Link><Link href={step(addDays(from, WEEK))} className={tab}>Later</Link></span></nav>
      <div className="grid gap-5">
        {appointments.length ? days.filter((day) => appointments.some((item) => item.day === day)).map((day) => (
          <Card key={day} title={dayName(day)}>
            <ul>
              {appointments.filter((item) => item.day === day).map((item) => {
                const problems = clashes(item, appointments, taken);
                return (
                  <li key={item.id} className="border-t border-line py-4 first:border-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <b className="font-semibold tabular-nums">{item.starts}{item.ends && ` to ${item.ends}`}</b>
                      <Link href={`/studio/${org.handle}/models/${item.model_id}`} className="font-semibold wrap-anywhere underline underline-offset-4">{item.model}</Link>
                      <span className="wrap-anywhere">{kindNames[item.kind]}{item.client && ` with ${item.client}`}</span>
                      {item.result && <Badge tone={item.result === "went" ? "good" : "bad"}>{resultNames[item.result]}</Badge>}
                      {problems.map((problem) => <Badge key={problem} tone="warn">{problem}</Badge>)}
                    </div>
                    <p className="wrap-anywhere text-soft">{[item.place, item.meet && `ask for ${item.meet}`].filter(Boolean).join(", ")}</p>
                    {item.for_model && <p className="wrap-anywhere whitespace-pre-line">{item.for_model}</p>}
                    {item.feedback && <p className="wrap-anywhere text-soft print:hidden">They said: {item.feedback}</p>}
                    {canWrite && (
                      <div className="flex flex-wrap items-start gap-x-4">
                        <Fold title={item.day <= today && !item.result ? "Note how it went" : "Change"}><SaveForm path={`${org.handle}/appointments/${item.id}`} method="PUT" button="Save"><AppointmentFields item={item} clients={item.client_id && !clientChoices.some(({ value }) => value === item.client_id) ? [...clientChoices, { value: item.client_id, name: item.client ?? "" }] : clientChoices} /></SaveForm></Fold>
                        <Press path={`${org.handle}/appointments/${item.id}`} about={`${item.model}, ${item.starts}`} ask={`Delete this appointment for ${item.model}?`}>Delete</Press>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        )) : <Empty><p>Nothing in these seven days.</p></Empty>}
        {canWrite && <Card title="Add an appointment" className="print:hidden"><SaveForm path={`${org.handle}/appointments`} button="Add" lists={["models"]}><AppointmentFields clients={clientChoices} day={from} /><Ticks legend="Who’s going" name="models" on={model ? [model.id] : []} none="Add a model under Models first." options={everyone.filter(({ status }) => status !== "archived").map(({ id, name }) => ({ value: id, name }))} /></SaveForm></Card>}
      </div>
    </>
  );
}
