import { copyDocument, setFees } from "@/lib/platform/contracts/documents";
import { cancelDocument, extendDocument, sendDocument } from "@/lib/platform/contracts/sending";
import { oneOf } from "@/lib/platform/input";
import { requireMember } from "@/lib/platform/session";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string; action: string }> };

export const POST = route(async (request, { params }: Context) => {
  const { org, id, action } = await params;
  const member = await requireMember(request, org, "write");
  const input = await readJson(request, 2000);
  switch (action) {
    case "send": return reply(await sendDocument(member, id, input));
    case "copy": return reply(await copyDocument(member, id), 201);
    case "cancel": await cancelDocument(member, id, input); break;
    case "extend": await extendDocument(member, id, input); break;
    case "fees": await setFees(member, id, oneOf(input.fees, ["on", "off"], "The fees setting") === "on"); break;
    default: throw new Refuse(404, "There is nothing here.");
  }
  return reply({ ok: true });
});
