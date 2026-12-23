import { answerApplication, deleteApplication } from "@/lib/platform/models/applications";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Args = { params: Promise<{ org: string; id: string }> };

export const PUT = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  return reply(await answerApplication(await requireMember(request, org, "write"), id, await readJson(request, 1000)));
});
export const DELETE = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  await deleteApplication(await requireMember(request, org, "write"), id);
  return reply({ ok: true });
});
