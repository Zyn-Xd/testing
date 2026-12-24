import { requireMember } from "@/lib/platform/session";
import { shareNote, removeNote } from "@/lib/platform/training/plans";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

/** Send { shared } to show it to the model or hide it. */
export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await shareNote(await requireMember(request, org, "write"), id, await readJson(request));
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await removeNote(await requireMember(request, org, "write"), id);
  return reply({ ok: true });
});
