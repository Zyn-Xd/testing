import { deleteDraft, saveDraft } from "@/lib/platform/money/drafts";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Args = { params: Promise<{ org: string; id: string }> };

export const PUT = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "money");
  return reply({ version: await saveDraft(member, id, await readJson(request, 100_000)) });
});

export const DELETE = route(async (request, { params }: Args) => {
  const { org, id } = await params;
  await deleteDraft(await requireMember(request, org, "money"), id);
  return reply({ ok: true });
});
