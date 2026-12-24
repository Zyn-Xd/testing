import { pictureAnswer, sizeFrom } from "@/lib/platform/models/photos";
import { answerPhoto, offeredPicture } from "@/lib/platform/models/updates";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

export const GET = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  return pictureAnswer(await offeredPicture(member.org.id, id, sizeFrom(request)));
});
export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  await answerPhoto(member, id, await readJson(request));
  return reply({ ok: true });
});
