import { readSearch } from "@/lib/platform/contracts/access";
import { createDocument, listDocuments } from "@/lib/platform/contracts/documents";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string }> };

export const GET = route(async (request, { params }: Context) => {
  const member = await requireMember(request, (await params).org, "read");
  return reply(await listDocuments(member, readSearch(Object.fromEntries(new URL(request.url).searchParams))));
});

export const POST = route(async (request, { params }: Context) => {
  const member = await requireMember(request, (await params).org, "write");
  return reply(await createDocument(member, await readJson(request, 2000)), 201);
});
