import { cardPhoto } from "@/lib/platform/models/cards";
import { Refuse, route } from "@/lib/server/http";

/** A photo on a comp card opened by private link. */
export const GET = route(async (request, { params }: { params: Promise<{ token: string; photo: string }> }) => {
  const { token, photo } = await params;
  const file = await cardPhoto(token, photo, new URL(request.url).searchParams.get("size") === "small" ? "small" : "big");
  if (!file) throw new Refuse(404, "That photo doesn’t exist, or this link has stopped working.");
  // Kept for a short time only, so a cancelled link soon stops showing anything.
  return new Response(Buffer.from(file.body, "base64"), { headers: { "content-type": file.type, "cache-control": "private, max-age=300", "x-robots-tag": "noindex" } });
});
