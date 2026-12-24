import { MAX_FILE } from "@/lib/platform/files/types";
import { sendFile } from "@/lib/platform/me/files";
import { requireModel } from "@/lib/platform/me/visit";
import { limit } from "@/lib/server/auth";
import { Refuse, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ model: string }> }) => {
  const visit = await requireModel(request, (await params).model);
  if (Number(request.headers.get("content-length")) > MAX_FILE + 20_000) throw new Refuse(413, "That file is too big. The most is 4 MB.");
  await limit(request, `my-files:${visit.model_id}`, { mine: 30, everyone: 60, window: 3_600_000 });
  const form = await request.formData().catch(() => {
    throw new Refuse(400, "The file didn’t arrive.");
  });
  return reply({ id: await sendFile(visit, form) }, 201);
});
