import { newLink, turnOffLink } from "@/lib/platform/contracts/sending";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string; signer: string }> };

export const POST = route(async (request, { params }: Context) => {
  const { org, id, signer } = await params;
  return reply(await newLink(await requireMember(request, org, "write"), id, signer), 201);
});

export const DELETE = route(async (request, { params }: Context) => {
  const { org, id, signer } = await params;
  await turnOffLink(await requireMember(request, org, "write"), id, signer);
  return reply({ ok: true });
});
