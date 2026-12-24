import { ask } from "@/lib/platform/client-area/asks";
import { requireClient } from "@/lib/platform/client-area/visit";
import { limit } from "@/lib/server/auth";
import { readJson, reply, route } from "@/lib/server/http";

/** Asks for a booking, or for held dates to be confirmed or let go. */
export const POST = route(async (request, { params }: { params: Promise<{ client: string }> }) => {
  const visit = await requireClient(request, (await params).client);
  await limit(request, `client-asks:${visit.client_id}`, { mine: 60, everyone: 120, window: 3_600_000 });
  return reply({ id: await ask(visit, await readJson(request, 8000)) }, 201);
});
