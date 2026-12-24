import { requireMember } from "@/lib/platform/session";
import { remind } from "@/lib/platform/training/given";
import { reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  await remind(await requireMember(request, org, "write"), id);
  return reply({ ok: true });
});
