import { csvFile } from "@/lib/platform/clients/csv";
import { payCsv } from "@/lib/platform/me/pay";
import { requireModel } from "@/lib/platform/me/visit";
import { route } from "@/lib/server/http";

export const GET = route(async (request, { params }: { params: Promise<{ model: string }> }) =>
  csvFile(await payCsv(await requireModel(request, (await params).model)), "pay"));
