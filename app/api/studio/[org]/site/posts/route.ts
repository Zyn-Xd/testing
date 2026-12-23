import { requireMember } from "@/lib/platform/session";
import { addPost } from "@/lib/platform/site/posts";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "manage");
  return reply({ id: await addPost(member, await readJson(request, 1000)) }, 201);
});
