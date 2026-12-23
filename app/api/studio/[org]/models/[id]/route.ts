import { changeModel, getProfile } from "@/lib/platform/models/profile";
import { readDetails } from "@/lib/platform/models/read";
import { todayIn } from "@/lib/platform/models/rules";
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
  await changeModel(member, id, readDetails(await readJson(request), todayIn(member.org.timezone)));
  return reply({ ok: true });
});
