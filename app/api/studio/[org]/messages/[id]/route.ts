import { changeTemplate, deleteTemplate } from "@/lib/platform/messages/templates";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Args = { params: Promise<{ org: string; id: string }> };

export const PUT = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  await changeTemplate(await requireMember(request, org, "write"), id, await readJson(request, 20_000));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  await deleteTemplate(await requireMember(request, org, "write"), id);
  return reply({ ok: true });
});
