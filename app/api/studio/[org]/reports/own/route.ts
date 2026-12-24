import { addOwn, listOwn } from "@/lib/platform/reports/own";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string }> };

export const GET = route(async (request, { params }: Context) => reply({ reports: await listOwn(await requireMember(request, (await params).org, "read")) }));

export const POST = route(async (request, { params }: Context) => {
  const member = await requireMember(request, (await params).org, "write");
  return reply({ id: await addOwn(member, await readJson(request)) }, 201);
});
