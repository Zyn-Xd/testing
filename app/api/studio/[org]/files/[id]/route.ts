import { fileAnswer, openFile, removeFile, shareFile } from "@/lib/platform/files/files";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

export const GET = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  return fileAnswer(await openFile(await requireMember(request, org, "write"), id));
});
/** Send { shared: true } to show a model's file in their own account, or false to stop. */
export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  await shareFile(member, id, (await readJson(request, 1000)).shared === true);
  return reply({ ok: true });
});
export const DELETE = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await removeFile(await requireMember(request, org, "write"), id);
  return reply({ ok: true });
});
