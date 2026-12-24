import { MAX_FILE } from "@/lib/platform/files/types";
import { sendCost } from "@/lib/platform/me/costs";
import { requireModel } from "@/lib/platform/me/visit";
import { limit } from "@/lib/server/auth";
import { Refuse, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ model: string }> }) => {
  const visit = await requireModel(request, (await params).model);
  if (Number(request.headers.get("content-length")) > MAX_FILE + 20_000) throw new Refuse(413, "That file is too big. The most is 4 MB.");
  await limit(request, `my-costs:${visit.model_id}`, { mine: 40, everyone: 80, window: 3_600_000 });
  const form = await request.formData().catch(() => {
    throw new Refuse(400, "The form didn’t arrive.");
  });
  return reply({ id: await sendCost(visit, form) }, 201);
});
