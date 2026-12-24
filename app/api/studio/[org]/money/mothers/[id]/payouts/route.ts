import { payMother } from "@/lib/platform/money/mothers";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  await payMother(await requireMember(request, org, "money"), id, await readJson(request));
  return reply({ ok: true }, 201);
});
