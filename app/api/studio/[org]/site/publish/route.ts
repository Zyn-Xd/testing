import { whole } from "@/lib/platform/input";
import { requireMember } from "@/lib/platform/session";
import { publish, takeOffline } from "@/lib/platform/site/publish";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string }> };

export const POST = route(async (request, { params }: Context) => {
  const member = await requireMember(request, (await params).org, "manage");
  await publish(member, whole((await readJson(request, 200)).revision, "The revision", 1, 1e9));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Context) => {
  await takeOffline(await requireMember(request, (await params).org, "manage"));
  return reply({ ok: true });
});
