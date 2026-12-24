import { pictureAnswer } from "@/lib/platform/models/photos";
import { requireMember } from "@/lib/platform/session";
import { changeBlock, deleteBlock, pictureOf } from "@/lib/platform/training/lessons";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

/** The picture in a block. */
export const GET = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "read");
  return pictureAnswer(await pictureOf(member.org.id, id));
});
export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await changeBlock(await requireMember(request, org, "write"), id, await readJson(request, 12_000));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await deleteBlock(await requireMember(request, org, "write"), id);
  return reply({ ok: true });
});
