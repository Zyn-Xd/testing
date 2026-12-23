import { saveSearch } from "@/lib/platform/models/searches";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) =>
  reply({ id: await saveSearch(await requireMember(request, (await params).org, "write"), await readJson(request, 2000)) }, 201));
