import { addComment } from "@/lib/platform/comments";
import { requireMember } from "@/lib/platform/session";
import { limit } from "@/lib/server/auth";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "write");
  await limit(request, `comments:${member.user.id}`, { mine: 200, everyone: 200, window: 3_600_000 });
  return reply({ id: await addComment(member, await readJson(request, 10_000)) }, 201);
});
