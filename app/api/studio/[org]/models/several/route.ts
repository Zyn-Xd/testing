import { changeSeveral } from "@/lib/platform/models/several";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const PUT = route(async (request, { params }: { params: Promise<{ org: string }> }) =>
  reply({ changed: await changeSeveral(await requireMember(request, (await params).org, "write"), await readJson(request, 10_000)) }));
