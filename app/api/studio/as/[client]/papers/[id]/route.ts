import { answerClientQuote } from "@/lib/platform/client-area/papers";
import { needMoney, requireClient } from "@/lib/platform/client-area/visit";
import { readJson, reply, route } from "@/lib/server/http";

/** Accepts or declines a quote. */
export const POST = route(async (request, { params }: { params: Promise<{ client: string; id: string }> }) => {
  const { client, id } = await params;
  await answerClientQuote(needMoney(await requireClient(request, client)), id, await readJson(request, 1000));
  return reply({ ok: true });
});
