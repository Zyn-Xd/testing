import { oneOf } from "@/lib/platform/input";
import { changeBook, getPhotoFile, makeCover, pickForCard, removePhoto } from "@/lib/platform/models/photos";
import { books } from "@/lib/platform/models/rules";
import { requireMember } from "@/lib/platform/session";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string; photo: string }> };

export const GET = route(async (request, { params }: Context) => {
  const { org, id, photo } = await params;
  const member = await requireMember(request, org, "read");
  const file = await getPhotoFile(member.org.id, id, photo, new URL(request.url).searchParams.get("size") === "small" ? "small" : "big");
  if (!file) throw new Refuse(404, "That photo doesn’t exist.");
  // Kept only by this person's browser, and not for long, so it doesn't outlast their access by much.
  return new Response(Buffer.from(file.body, "base64"), { headers: { "content-type": file.type, "cache-control": "private, max-age=3600", vary: "cookie" } });
});

/** Send { cover: true } to make it the cover, { card: true } or { card: false } to pick it for the comp card or not, or { book } to move it to the other book. */
export const PUT = route(async (request, { params }: Context) => {
  const { org, id, photo } = await params;
  const member = await requireMember(request, org, "write");
  const input = await readJson(request, 1000);
  if (input.cover === true) await makeCover(member, id, photo);
  else if (typeof input.card === "boolean") await pickForCard(member, id, photo, input.card);
  else await changeBook(member, id, photo, oneOf(input.book, books, "The book"));
  return reply({ ok: true });
});

export const DELETE = route(async (request, { params }: Context) => {
  const { org, id, photo } = await params;
  await removePhoto(await requireMember(request, org, "write"), id, photo);
  return reply({ ok: true });
});
