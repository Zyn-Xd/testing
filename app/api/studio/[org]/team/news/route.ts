import { requireMember } from "@/lib/platform/session";
import { pageNumber } from "@/lib/platform/team/history";
import { listNews, markNewsRead, postNews } from "@/lib/platform/team/news";
import { readJson, reply, route } from "@/lib/server/http";

type Params = { params: Promise<{ org: string }> };

export const GET = route(async (request, { params }: Params) => {
  const member = await requireMember(request, (await params).org, "read");
  return reply(await listNews(member, pageNumber(new URL(request.url).searchParams.get("page") ?? undefined)));
});
export const POST = route(async (request, { params }: Params) => {
  const member = await requireMember(request, (await params).org, "manage");
  return reply({ id: await postNews(member, await readJson(request, 6000)) }, 201);
});
/** Marks every announcement as read for the person asking. */
export const PUT = route(async (request, { params }: Params) => {
  await markNewsRead(await requireMember(request, (await params).org, "read"));
  return reply({ ok: true });
});
