import type { Input } from "@/lib/platform/input";
import { createLink } from "@/lib/platform/money/links";
import { copyDocument, takeTurn } from "@/lib/platform/money/repeats";
import { addPayment, credit, issue, recordAnswer, voidIt } from "@/lib/platform/money/steps";
import { requireMember } from "@/lib/platform/session";
import type { Member } from "@/lib/platform/types";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

const steps: Record<string, (member: Member, id: string, input: Input) => Promise<object>> = { issue, void: voidIt, answer: recordAnswer, credit, payments: addPayment, links: createLink, copy: async (member, id) => ({ id: await copyDocument(member, id) }), "repeat-now": takeTurn };

/** Everything that can happen to a document once its draft is ready. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string; step: string }> }) => {
  const { org, id, step } = await params;
  const member = await requireMember(request, org, "money");
  if (!Object.hasOwn(steps, step)) throw new Refuse(404, "There is no such step.");
  return reply({ ok: true, ...(await steps[step](member, id, await readJson(request))) }, 201);
});
