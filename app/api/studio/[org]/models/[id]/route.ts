import { changeModel, editable, getProfile } from "@/lib/platform/models/profile";
import { readDetails } from "@/lib/platform/models/read";
import { todayIn } from "@/lib/platform/models/rules";
import { needUnchanged } from "@/lib/platform/seen";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

export const GET = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  return reply({ model: await getProfile(await requireMember(request, org, "read"), id) });
});

export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  const input = await readJson(request);
  const details = readDetails(input, todayIn(member.org.timezone));
  if (input.seen) await needUnchanged(input.seen, editable(await getProfile(member, id)), "model");
  await changeModel(member, id, details);
  return reply({ ok: true });
});
