import { requireMember } from "@/lib/platform/session";
import { deletePost, savePost } from "@/lib/platform/site/posts";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; post: string }> };

export const PUT = route(async (request, { params }: Context) => {
  const { org, post } = await params;
  return reply(await savePost(await requireMember(request, org, "manage"), post, await readJson(request, 100_000)));
});
export const DELETE = route(async (request, { params }: Context) => {
  const { org, post } = await params;
  await deletePost(await requireMember(request, org, "manage"), post);
  return reply({ ok: true });
});
