import { requireMember } from "@/lib/platform/session";
import { addNote } from "@/lib/platform/training/plans";
import { readJson, reply, route } from "@/lib/server/http";

/** Adds a note. It stays private unless `shared` is sent. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  return reply({ id: await addNote(await requireMember(request, org, "write"), id, await readJson(request)) }, 201);
});
