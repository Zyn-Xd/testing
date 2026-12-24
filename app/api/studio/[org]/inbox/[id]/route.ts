import { requireMember } from "@/lib/platform/session";
import { answerTalk, closeTalk } from "@/lib/platform/talks/agency";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

export const POST = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await answerTalk(await requireMember(request, org, "write"), id, await readJson(request, 24_000));
  return reply({ ok: true }, 201);
});
/** Send { closed: true } to put it away, or false to bring it back. */
export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await closeTalk(await requireMember(request, org, "write"), id, await readJson(request, 200));
  return reply({ ok: true });
});
