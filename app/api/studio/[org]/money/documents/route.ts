import { oneOf } from "@/lib/platform/input";
import { createDraft, invoiceFromJob, invoiceFromQuote } from "@/lib/platform/money/drafts";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

/** Starts a quote or an invoice: from the lines sent, or from `from_job` or `from_quote`. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "money");
  const input = await readJson(request, 100_000);
  const id = input.from_job
    ? await invoiceFromJob(member, input.from_job)
    : input.from_quote
      ? await invoiceFromQuote(member, input.from_quote)
      : await createDraft(member, oneOf(input.kind, ["quote", "invoice"] as const, "The kind"), input);
  return reply({ id }, 201);
});
