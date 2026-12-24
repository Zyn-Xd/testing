import { requireClient } from "@/lib/platform/client-area/visit";
import { partyOf } from "@/lib/platform/talks/own";
import { startRoute } from "@/lib/platform/talks/routes";

export const POST = startRoute(async (request, { client }) => partyOf(await requireClient(request, client)));
