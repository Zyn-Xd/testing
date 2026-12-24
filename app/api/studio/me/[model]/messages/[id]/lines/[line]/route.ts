import { requireModel } from "@/lib/platform/me/visit";
import { partyOf } from "@/lib/platform/talks/own";
import { takeBackRoute } from "@/lib/platform/talks/routes";

export const DELETE = takeBackRoute(async (request, { model }) => partyOf(await requireModel(request, model)));
