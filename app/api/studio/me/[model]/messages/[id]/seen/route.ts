import { requireModel } from "@/lib/platform/me/visit";
import { partyOf } from "@/lib/platform/talks/own";
import { seenRoute } from "@/lib/platform/talks/routes";

export const POST = seenRoute(async (request, { model }) => partyOf(await requireModel(request, model)));
