import { requireMember } from "@/lib/platform/session";
import { readFilter, readHistory } from "@/lib/platform/team/history";
import { reply, route } from "@/lib/server/http";

type Params = { params: Promise<{ org: string }> };

/** History lines can mention money, so they're only for people who run the workspace. */
export const GET = route(async (request, { params }: Params) => {
  const { org } = await requireMember(request, (await params).org, "manage");
  return reply(await readHistory(org, readFilter(Object.fromEntries(new URL(request.url).searchParams))));
});
