import { fileAnswer } from "@/lib/platform/files/files";
import { openOwnFile, takeBackFile } from "@/lib/platform/me/files";
import { requireModel } from "@/lib/platform/me/visit";
import { reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ model: string; id: string }> };

export const GET = route(async (request, { params }: Context) => {
  const { model, id } = await params;
  return fileAnswer(await openOwnFile(await requireModel(request, model), id));
});
export const DELETE = route(async (request, { params }: Context) => {
  const { model, id } = await params;
  await takeBackFile(await requireModel(request, model), id);
  return reply({ ok: true });
});
