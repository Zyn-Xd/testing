import { deleteNote } from "@/lib/platform/castings/people";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const DELETE = route(async (request, { params }: { params: Promise<{ org: string; id: string; noteId: string }> }) => {
  const { org, id, noteId } = await params;
  await deleteNote(await requireMember(request, org, "write"), id, noteId);
  return reply({ ok: true });
});
