import { requireClient } from "@/lib/platform/client-area/visit";
import { partyOf } from "@/lib/platform/talks/own";
import { takeBackRoute } from "@/lib/platform/talks/routes";

export const DELETE = takeBackRoute(async (request, { client }) => partyOf(await requireClient(request, client)));
