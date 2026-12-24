import { Pages, toPage } from "@/components/studio/pages";
import { notFound, redirect } from "next/navigation";
import { ClientAccounts } from "@/components/studio/clients/accounts";
import { BillingForm } from "@/components/studio/clients/billing-form";
import { Contacts } from "@/components/studio/clients/contacts";
import { Log } from "@/components/studio/clients/log";
import { Facts } from "@/components/studio/clients/parts";
import { StatusButton } from "@/components/studio/clients/status-button";
import { ClientTasks } from "@/components/studio/clients/tasks";
import { Erase } from "@/components/studio/erase";
import { Comments } from "@/components/studio/comments";
import { Files } from "@/components/studio/files";
import { CreditCard } from "@/components/studio/money/credit-card";
import { Badge, ButtonLink, Card, PageHead, Table } from "@/components/studio/ui";
import { dayName } from "@/lib/format";
import { billingOf, contactsOf, findClient, jobsOf, LOG_PAGE, logOf, mergedInto, pageNumber, peopleIn, tagsOf, tasksOf, todayIn } from "@/lib/platform/clients/queries";
import { clientTypes } from "@/lib/platform/clients/types";
import { listClientAccounts } from "@/lib/platform/client-area/accounts";
import { talkAbout } from "@/lib/platform/comments";
import { listFiles } from "@/lib/platform/files/files";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import type { JobStatus } from "@/lib/platform/types";
import { recordTitle } from "@/lib/platform/tab";

export const generateMetadata = recordTitle("clients", "Client");
const jobNames: Record<JobStatus, string> = { enquiry: "Enquiry", option: "Option", confirmed: "Confirmed", done: "Done", cancelled: "Cancelled" };
type Props = { params: Promise<{ org: string; client: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const { org: handle, client: id } = await params;
  const member = await pageMember(handle);
  const { org, role } = member;
  const base = `/studio/${org.handle}/clients`;
  const client = await findClient(org.id, id);
  if (!client) notFound();
  if (client.into_id) redirect(`${base}/${client.into_id}`);

  const canWrite = can(role, "write");
  const money = can(role, "money");
  const logPage = pageNumber((await searchParams).log);
  const [tags, contacts, log, tasks, { jobs, total }, people, merged, billing, talk, files, access] = await Promise.all([
    tagsOf(org.id, id), contactsOf(org.id, id), logOf(org.id, id, logPage), tasksOf(org.id, id), jobsOf(org.id, id), peopleIn(org.id), mergedInto(org.id, id, money), money ? billingOf(org.id, id) : null, talkAbout(member, "client", id), canWrite ? listFiles(member, "client", id) : [], canWrite ? listClientAccounts(org.id, id) : null,
  ]);
  const today = todayIn(org);
  const path = `${org.handle}/clients/${id}`;
  return (
    <>
      <PageHead title={client.name} note={clientTypes[client.type]}>
        {client.status === "archived" && <Badge>Archived</Badge>}
        {money && <ButtonLink look="quiet" href={`${base}/${id}/statement`}>Statement</ButtonLink>}
        {canWrite && <><ButtonLink look="quiet" href={`/studio/${org.handle}/messages/write?client=${id}`}>Write a message</ButtonLink><ButtonLink href={`${base}/${id}/edit`}>Change</ButtonLink><ButtonLink look="quiet" href={`${base}/${id}/merge`}>Merge</ButtonLink><StatusButton org={org.handle} id={id} status={client.status} /></>}
      </PageHead>
      <div className="grid items-start gap-5 lg:grid-cols-[3fr_2fr]">
        <div className="grid gap-5">
          <Card title="Details">
            <Facts rows={[
              ["Email", client.email && <a className="underline" href={`mailto:${client.email}`}>{client.email}</a>],
              ["Phone", client.phone && <a className="underline" href={`tel:${client.phone.replace(/[^\d+]/g, "")}`}>{client.phone}</a>],
              ["Website", client.website && <a className="underline" href={client.website} target="_blank" rel="noopener noreferrer">{client.website.replace(/^https?:\/\//, "")}</a>],
              ["Where they came from", client.source], ["Tags", tags.join(", ")], ["Notes", client.notes],
            ]} />
            {!client.email && !client.phone && !client.website && <p className="mt-3 text-soft">No email, phone or website yet.</p>}
          </Card>
          <Card title="Follow-ups"><ClientTasks org={org.handle} canWrite={canWrite} people={people} today={today} clientId={id} open={tasks.open} done={tasks.done} /></Card>
          <Card title="Calls, emails and meetings">
            <Log path={`${path}/log`} canWrite={canWrite} today={today} entries={log.entries} />
            <Pages to={toPage(`${base}/${id}`, {}, "log")} page={logPage} total={log.total} size={LOG_PAGE} />
          </Card>
        </div>
        <div className="grid gap-5">
          <Comments {...talk} handle={org.handle} about="client" record={id} me={member.user.id} timezone={org.timezone} canWrite={canWrite} canManage={can(role, "manage")} />
          <Card title="Contacts"><Contacts path={`${path}/contacts`} canWrite={canWrite} contacts={contacts} /></Card>
          {access && client.status !== "archived" && <ClientAccounts path={path} name={client.name} email={contacts.find((one) => one.main)?.email || client.email} canMoney={money} {...access} />}
          {money && <Card title="Billing"><BillingForm org={org.handle} id={id} billing={billing} /></Card>}
          {money && <CreditCard org={org} id={id} />}
          <Card title="Bookings">
            {jobs.length ? (
              <Table label="Bookings" head={["Booking", "Starts", "Status"]}>
                {jobs.map((job) => <tr key={job.id}><td className="font-semibold [overflow-wrap:anywhere]">{job.title}</td><td className="whitespace-nowrap">{job.starts_on && dayName(job.starts_on, "en", "short")}</td><td>{jobNames[job.status]}</td></tr>)}
              </Table>
            ) : <p>No bookings with this client yet.</p>}
            {total > jobs.length && <p className="mt-3">Showing the latest {jobs.length} of {total}.</p>}
          </Card>
          {canWrite && <Files handle={org.handle} about="client" record={id} files={files} today={today} canMoney={money} />}
          {merged.length > 0 && (
            <Card title="Merged into this client">
              {merged.map(({ billing: old, ...was }) => (
                <details key={was.id}>
                  <summary className="min-h-11 content-center font-semibold [overflow-wrap:anywhere]">{was.name}, {dayName(new Date(was.merged_at).toISOString().slice(0, 10), "en", "short")}</summary>
                  <Facts rows={[["Email", was.email], ["Website", was.website], ["Phone", was.phone], ["Where they came from", was.source], ["Notes", was.notes], ["Billing address", old?.address], ["Tax number", old?.tax_number], ["Days they have to pay", old?.terms_days]]} />
                </details>
              ))}
            </Card>
          )}
        </div>
      </div>
      {client.status === "archived" && can(role, "manage") && <Erase handle={org.handle} kind="clients" id={id} name={client.name} />}
    </>
  );
}
