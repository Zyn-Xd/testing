import { requireModel } from "@/lib/platform/me/visit";
import { partyOf } from "@/lib/platform/talks/own";
import { answerRoute } from "@/lib/platform/talks/routes";

export const POST = answerRoute(async (request, { model }) => partyOf(await requireModel(request, model)));
