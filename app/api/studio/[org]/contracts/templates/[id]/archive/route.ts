import { archiveTemplate } from "@/lib/platform/contracts/templates";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

export const POST = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  await archiveTemplate(member, id, (await readJson(request, 200)).archived === true);
  return reply({ ok: true });
});
