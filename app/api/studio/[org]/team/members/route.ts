import { can } from "@/lib/platform/permissions";
import { requireMember } from "@/lib/platform/session";
import { listPeople } from "@/lib/platform/team/people";
import { reply, route } from "@/lib/server/http";

type Params = { params: Promise<{ org: string }> };

/** Email addresses are only sent to people who run the team. */
export const GET = route(async (request, { params }: Params) => {
  const { org, role } = await requireMember(request, (await params).org, "read");
  const people = await listPeople(org.id);
  return reply({ people: can(role, "manage") ? people : people.map(({ email: _, ...person }) => person) });
});
