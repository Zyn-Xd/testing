import { labelsInUse, findModels } from "@/lib/platform/models/find";
import { addModel } from "@/lib/platform/models/profile";
import { readDetails, readFilters } from "@/lib/platform/models/read";
import { todayIn } from "@/lib/platform/models/rules";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string }> };

export const GET = route(async (request, { params }: Context) => {
  const member = await requireMember(request, (await params).org, "read");
  const [found, labels] = await Promise.all([findModels(member, readFilters(new URL(request.url).searchParams)), labelsInUse(member.org.id)]);
  return reply({ ...found, ...labels });
});

export const POST = route(async (request, { params }: Context) => {
  const member = await requireMember(request, (await params).org, "write");
  return reply({ id: await addModel(member, readDetails(await readJson(request), todayIn(member.org.timezone))) }, 201);
});
