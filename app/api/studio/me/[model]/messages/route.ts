import { requireModel } from "@/lib/platform/me/visit";
import { partyOf } from "@/lib/platform/talks/own";
import { startRoute } from "@/lib/platform/talks/routes";

export const POST = startRoute(async (request, { model }) => partyOf(await requireModel(request, model)));
