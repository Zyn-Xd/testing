import { requireMember } from "@/lib/platform/session";
import { confirmPassword } from "@/lib/platform/team/password";
import { deleteWorkspace, saveSettings } from "@/lib/platform/team/settings";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Params = { params: Promise<{ org: string }> };

export const PUT = route(async (request, { params }: Params) => {
  const member = await requireMember(request, (await params).org, "manage");
  await saveSettings(member, await readJson(request, 1000));
  return reply({ ok: true });
});

/** Deletes the workspace itself. */
export const DELETE = route(async (request, { params }: Params) => {
  const member = await requireMember(request, (await params).org, "manage");
  if (member.role !== "owner") throw new Refuse(403, "Only an owner can delete the workspace.");
  const input = await readJson(request, 1000);
  if (input.handle !== member.org.handle) throw new Refuse(400, "Type the workspace’s address exactly as it’s shown.");
  await confirmPassword(request, member.user, input.password);
  await deleteWorkspace(member);
  return reply({ ok: true });
});
