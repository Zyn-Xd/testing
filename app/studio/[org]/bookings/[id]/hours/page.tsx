import { HoursForm, InvoiceOvertime, RemoveHours, RulesForm } from "@/components/studio/bookings/hours-forms";
import { PrintStyle } from "@/components/studio/money/print";
import { PrintButton } from "@/components/studio/print-button";
import { ButtonLink, Card, Empty, PageHead, Table } from "@/components/studio/ui";
import { datesText, shortDay } from "@/lib/platform/bookings/days";
import { lengthText, overtime, worked } from "@/lib/platform/bookings/hours";
import { orMissing } from "@/lib/platform/bookings/missing";
import { loadHours } from "@/lib/platform/bookings/timesheet";
import { moneyText } from "@/lib/platform/money";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Hours" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const member = await pageMember(handle);
  const { org, role } = member;
  const { job, days, rules, invoice, people } = await orMissing(loadHours(member, id));
  const path = `${org.handle}/bookings/${job.id}`;
  const canWrite = can(role, "write");
  const canMoney = can(role, "money");
  const noted = people.some((person) => person.lines.length);
  const total = people.reduce((sum, person) => sum + (person.pay ?? 0), 0);
  return (
    <>
      <PageHead title="Hours" note={job.title}>
        <ButtonLink look="quiet" href={`/studio/${path}`}>Back to the booking</ButtonLink>
        {noted && <ButtonLink look="quiet" href={`/api/studio/${path}/hours/export`} download>Download as a spreadsheet</ButtonLink>}
        {noted && <PrintButton quiet />}
      </PageHead>
      <PrintStyle />
      <div className="grid gap-5">
        {canWrite && (job.starts_on && people.length ? <Card title="Note a day"><HoursForm path={path} models={people.map((p) => ({ value: p.model_id, name: p.name }))} first={job.starts_on} last={job.ends_on ?? job.starts_on} /><p className="mt-3 text-soft">Saving the same model and day again replaces what was there. A finish before the start counts as the next morning.</p></Card> : <Empty><p>Add dates and models to the booking first.</p></Empty>)}
        {canMoney && people.length > 0 && <Card title="Overtime"><RulesForm key={`${rules.day_minutes}-${rules.rate}`} path={path} rules={rules} /><p className="mt-3 max-w-[68ch] text-soft">A model’s fee covers {days === 1 ? "one full day" : `${days} full days`}, so one hour is worth the fee divided by {lengthText(days * rules.day_minutes)}. Check your agreement with the client before you charge for more.</p></Card>}
        {noted ? (
          <article id="paper" className="grid gap-5">
            <p className="font-semibold">{org.name}. {job.title}, {datesText(job.starts_on, job.ends_on)}</p>
            <Table label="Hours" head={["Model", "Day", "Started", "Finished", "Break", "Worked", "Overtime", "Note", ...(canWrite ? [""] : [])]}>
              {people.flatMap((person) => person.lines.map((line) => (
                <tr key={line.id}><td className="font-semibold">{person.name}</td><td className="whitespace-nowrap">{shortDay(line.day)}</td><td>{line.starts}</td><td>{line.ends}</td><td className="whitespace-nowrap">{lengthText(line.break_minutes)}</td><td className="whitespace-nowrap">{lengthText(worked(line))}</td><td className="whitespace-nowrap">{lengthText(overtime(line, rules))}</td><td className="wrap-anywhere">{line.note}</td>{canWrite && <td><RemoveHours path={path} line={line} about={`${person.name}, ${shortDay(line.day)}`} /></td>}</tr>
              )))}
            </Table>
            <ul className="grid gap-1">
              {people.filter((person) => person.lines.length).map((person) => <li key={person.model_id}><b className="font-semibold">{person.name}</b>: {lengthText(person.worked)} worked, {lengthText(person.over)} of it overtime{person.pay !== undefined && person.pay > 0 && `, worth ${moneyText(person.pay, org.currency)}`}</li>)}
            </ul>
            <div className="mt-8 hidden gap-10 print:grid print:grid-cols-2">{["For the client", "For the agency"].map((who) => <p key={who} className="border-t border-ink pt-2">{who}: name, signature and date</p>)}</div>
          </article>
        ) : people.length > 0 && <Empty><p>No hours noted yet.</p></Empty>}
        {canMoney && total > 0 && <div>{invoice ? <ButtonLink look="quiet" href={`/studio/${org.handle}/money/documents/${invoice}`}>Open the invoice for the overtime</ButtonLink> : <InvoiceOvertime handle={org.handle} id={job.id} />}</div>}
      </div>
    </>
  );
}
