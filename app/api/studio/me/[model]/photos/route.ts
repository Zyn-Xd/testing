import { offerPhoto, tellOfPhotos } from "@/lib/platform/me/profile";
import { requireModel } from "@/lib/platform/me/visit";
import { MAX_PHOTO, readPhotoFile } from "@/lib/platform/models/photos";
import { limit } from "@/lib/server/auth";
import { Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ model: string }> };

export const POST = route(async (request, { params }: Context) => {
  const visit = await requireModel(request, (await params).model);
  if (Number(request.headers.get("content-length")) > 2 * MAX_PHOTO + 10_000) throw new Refuse(413, "That photo is too big.");
  await limit(request, `my-photos:${visit.model_id}`, { mine: 60, everyone: 120, window: 3_600_000 });
  const form = await request.formData().catch(() => {
    throw new Refuse(400, "The photo didn’t arrive.");
  });
  const [big, small] = await Promise.all([readPhotoFile(form.get("big")), readPhotoFile(form.get("small"))]);
  const id = await offerPhoto(visit, form.get("note"), { big, small });
  if (form.get("last") === "yes") await tellOfPhotos(visit);
  return reply({ id }, 201);
});
