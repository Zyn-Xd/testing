import { markSeen } from "@/lib/platform/me/news";
import { requireModel } from "@/lib/platform/me/visit";
import { reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ model: string }> }) => {
  await markSeen(await requireModel(request, (await params).model));
  return reply({ ok: true });
});
