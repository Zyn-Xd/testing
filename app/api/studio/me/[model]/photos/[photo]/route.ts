import { ownPicture, takeBackPhoto } from "@/lib/platform/me/profile";
import { requireModel } from "@/lib/platform/me/visit";
import { pictureAnswer, sizeFrom } from "@/lib/platform/models/photos";
import { reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ model: string; photo: string }> };

export const GET = route(async (request, { params }: Context) => {
  const { model, photo } = await params;
  return pictureAnswer(await ownPicture(await requireModel(request, model), photo, sizeFrom(request)));
});
export const DELETE = route(async (request, { params }: Context) => {
  const { model, photo } = await params;
  await takeBackPhoto(await requireModel(request, model), photo);
  return reply({ ok: true });
});
