import { items, oneOf } from "@/lib/platform/input";
import { addPhoto, MAX_PHOTO, orderPhotos, readPhotoFile } from "@/lib/platform/models/photos";
import { books, MOST_PHOTOS } from "@/lib/platform/models/rules";
import { requireMember } from "@/lib/platform/session";
import { limit } from "@/lib/server/auth";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

export const POST = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  if (Number(request.headers.get("content-length")) > 2 * MAX_PHOTO + 10_000) throw new Refuse(413, "That photo is too big.");
  await limit(request, `photos:${member.org.id}`, { mine: 300, everyone: 1000, window: 3_600_000 });
  const form = await request.formData().catch(() => {
    throw new Refuse(400, "The photo didn’t arrive.");
  });
  const book = oneOf(form.get("book"), books, "The book");
  const [big, small] = await Promise.all([readPhotoFile(form.get("big")), readPhotoFile(form.get("small"))]);
  return reply({ id: await addPhoto(member, id, book, { big, small }) }, 201);
});

/** Puts a whole book in a new order. */
export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  const input = await readJson(request, 5000);
  await orderPhotos(member, id, oneOf(input.book, books, "The book"), items(input.ids, "photos", MOST_PHOTOS).map(String));
  return reply({ ok: true });
});
