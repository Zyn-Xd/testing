import { decline, openSigning, sign } from "@/lib/platform/contracts/signing";
import { oneOf } from "@/lib/platform/input";
import { limit } from "@/lib/server/auth";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ token: string }> }) => {
  const { token } = await params;
  await limit(request, "contract-link", { mine: 40, everyone: 5000, window: 900_000 });
  const input = await readJson(request, 3000);
  const action = oneOf(input.action, ["open", "sign", "decline"], "The action");
  await { open: () => openSigning(token), sign: () => sign(token, input), decline: () => decline(token, input) }[action]();
  return reply({ ok: true });
});
