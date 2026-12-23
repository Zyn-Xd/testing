import { HandOver } from "@/components/studio/team/hand-over";
import { AddressForm, DeleteWorkspace, SettingsForm } from "@/components/studio/team/settings-forms";
import { ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { pageMember } from "@/lib/platform/session";
import { listPeople } from "@/lib/platform/team/people";

export const metadata = { title: "Workspace settings" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org, role } = await pageMember((await params).org, "manage");
  const isOwner = role === "owner";
  const others = isOwner ? (await listPeople(org.id)).filter((p) => p.role !== "owner").map(({ id, name }) => ({ id, name })) : [];
  // The saved one may be missing from the list, because some places have more than one name.
  const timezones = [...new Set([org.timezone, "UTC", ...Intl.supportedValuesOf("timeZone")])].sort();
  return (
    <>
      <PageHead title="Settings" />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title="Workspace"><SettingsForm key={org.name + org.currency + org.timezone} org={org} timezones={timezones} /></Card>
        <Card title="Web address"><AddressForm handle={org.handle} /></Card>
        {isOwner && <Card title="Hand over"><HandOver handle={org.handle} people={others} /></Card>}
        {isOwner && <Card title="Take a copy"><p>One file with everything in this workspace: models, clients, bookings, castings, contracts, money and the website. Photo files and private links aren’t in it. Keep it somewhere safe, because it has personal details.</p><ButtonLink look="quiet" className="mt-4" href={`/api/studio/${org.handle}/team/backup`} download>Download everything</ButtonLink></Card>}
        {isOwner && <Card title="Delete"><DeleteWorkspace handle={org.handle} name={org.name} /></Card>}
      </div>
    </>
  );
}
