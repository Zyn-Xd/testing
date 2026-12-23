import { InviteForm, OpenInvites } from "@/components/studio/team/invites";
import { PeopleList } from "@/components/studio/team/people-list";
import { ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { listInvites } from "@/lib/platform/team/invites";
import { listPeople } from "@/lib/platform/team/people";
import { dateText } from "@/lib/platform/team/time";

export const metadata = { title: "People" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org, user, role } = await pageMember((await params).org);
  const runs = can(role, "manage");
  const [people, invites] = await Promise.all([listPeople(org.id), runs ? listInvites(org.id) : []]);
  const shown = people.map((p) => ({ id: p.id, role: p.role, name: p.name, since: dateText(p.created_at, org.timezone), ...(runs && { email: p.email }) }));
  return (
    <>
      <PageHead title="People" note={people.length === 1 ? "Only you, so far." : `${people.length} people in ${org.name}`}><ButtonLink look="quiet" href="/account">Your account</ButtonLink></PageHead>
      <PeopleList handle={org.handle} me={{ id: user.id, role }} people={shown} />
      {runs && (
        <div className="mt-8 grid items-start gap-5 lg:grid-cols-2">
          <Card title="Invite someone"><InviteForm handle={org.handle} myRole={role} /></Card>
          <Card title="Open invites"><OpenInvites handle={org.handle} myRole={role} invites={invites.map((i) => ({ id: i.id, email: i.email, role: i.role, by: i.by_name, ends: dateText(i.expires_at, org.timezone) }))} /></Card>
        </div>
      )}
    </>
  );
}
