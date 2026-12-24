import { answerClientPackage } from "@/lib/platform/client-area/packages";
import { requireClient } from "@/lib/platform/client-area/visit";
import { limit } from "@/lib/server/auth";
import { readJson, reply, route } from "@/lib/server/http";

/** A yes, maybe or no about one model, or a comment. */
export const PUT = route(async (request, { params }: { params: Promise<{ client: string; id: string }> }) => {
  const { client, id } = await params;
  const visit = await requireClient(request, client);
  await limit(request, `client-answers:${visit.client_id}`, { mine: 300, everyone: 600, window: 3_600_000 });
  await answerClientPackage(visit, id, await readJson(request, 3000));
  return reply({ ok: true });
});
