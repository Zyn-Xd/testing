import { requireClient } from "@/lib/platform/client-area/visit";
import { partyOf } from "@/lib/platform/talks/own";
import { seenRoute } from "@/lib/platform/talks/routes";

export const POST = seenRoute(async (request, { client }) => partyOf(await requireClient(request, client)));
