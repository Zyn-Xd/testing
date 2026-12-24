import { takeBackAsk } from "@/lib/platform/client-area/asks";
import { requireClient } from "@/lib/platform/client-area/visit";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ client: string; id: string }> }) => {
  const { client, id } = await params;
  await takeBackAsk(await requireClient(request, client), id);
  return reply({ ok: true });
});
