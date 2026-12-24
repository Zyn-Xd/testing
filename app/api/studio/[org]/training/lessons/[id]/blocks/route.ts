import { MAX_PHOTO, readPhotoFile } from "@/lib/platform/models/photos";
import { requireMember } from "@/lib/platform/session";
import { getLesson, reorder } from "@/lib/platform/training/guides";
import { addBlock } from "@/lib/platform/training/lessons";
import { limit } from "@/lib/server/auth";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

/** Adds a block at the end. A picture comes as a form with the file in it, everything else as data. */
export const POST = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) return reply({ id: await addBlock(member, id, await readJson(request, 12_000)) }, 201);
  if (Number(request.headers.get("content-length")) > MAX_PHOTO + 10_000) throw new Refuse(413, "That picture is too big.");
  await limit(request, `photos:${member.org.id}`, { mine: 300, everyone: 1000, window: 3_600_000 });
  const form = await request.formData().catch(() => {
    throw new Refuse(400, "The picture didn’t arrive.");
  });
  return reply({ id: await addBlock(member, id, { kind: "picture", body: form.get("body") }, await readPhotoFile(form.get("picture"))) }, 201);
});
export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  await getLesson(member.org.id, id);
  await reorder(member.org.id, "training_blocks", id, await readJson(request, 6000));
  return reply({ ok: true });
});
