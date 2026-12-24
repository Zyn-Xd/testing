import { requireClient } from "@/lib/platform/client-area/visit";
import { partyOf } from "@/lib/platform/talks/own";
import { answerRoute } from "@/lib/platform/talks/routes";

export const POST = answerRoute(async (request, { client }) => partyOf(await requireClient(request, client)));
