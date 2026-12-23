import { requireMember } from "@/lib/platform/session";
import { confirmPassword } from "@/lib/platform/team/password";
import { handOver } from "@/lib/platform/team/people";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Params = { params: Promise<{ org: string }> };

export const POST = route(async (request, { params }: Params) => {
  const member = await requireMember(request, (await params).org, "manage");
  if (member.role !== "owner") throw new Refuse(403, "Only an owner can hand over the workspace.");
  const input = await readJson(request, 1000);
  await confirmPassword(request, member.user, input.password);
  await handOver(member, input.person);
  return reply({ ok: true });
});
