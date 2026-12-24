import { requireModel } from "@/lib/platform/me/visit";
import { pictureAnswer } from "@/lib/platform/models/photos";
import { ownPicture, tickItem } from "@/lib/platform/training/own";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ model: string; id: string }> };

/** The picture in a block. */
export const GET = route(async (request, { params }: Context) => {
  const { model, id } = await params;
  return pictureAnswer(await ownPicture(await requireModel(request, model), id));
});
/** Ticks an item of a checklist: { item, on }. */
export const PUT = route(async (request, { params }: Context) => {
  const { model, id } = await params;
  await tickItem(await requireModel(request, model), id, await readJson(request, 1000));
  return reply({ ok: true });
});
