import { clientPhoto } from "@/lib/platform/client-area/packages";
import { requireClient } from "@/lib/platform/client-area/visit";
import { pictureAnswer, sizeFrom } from "@/lib/platform/models/photos";
import { route } from "@/lib/server/http";

export const GET = route(async (request, { params }: { params: Promise<{ client: string; id: string; photo: string }> }) => {
  const { client, id, photo } = await params;
  return pictureAnswer(await clientPhoto(await requireClient(request, client), id, photo, sizeFrom(request)));
});
