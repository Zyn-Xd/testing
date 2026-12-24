import { requireMember } from "@/lib/platform/session";
import { changeFeedback, removeFeedback } from "@/lib/platform/training/plans";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

/** Send { shared } to show it to the model or hide it, or the words to change them. */
export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await changeFeedback(await requireMember(request, org, "write"), id, await readJson(request));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await removeFeedback(await requireMember(request, org, "write"), id);
  return reply({ ok: true });
});
