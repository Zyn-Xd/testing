import { agreeToAsk, refuseAsk } from "@/lib/platform/clients/asks";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

/** Makes an enquiry from a request. */
export const POST = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  return reply({ id: await agreeToAsk(await requireMember(request, org, "write"), id) }, 201);
});
/** Says no, with a few words for the client. */
export const PUT = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await refuseAsk(await requireMember(request, org, "write"), id, await readJson(request, 3000));
  return reply({ ok: true });
});
