import { importCsv, previewImport } from "@/lib/platform/clients/spreadsheet";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string }> };

/** Without `save`, only says what would happen. */
export const POST = route(async (request, { params }: Context) => {
  const member = await requireMember(request, (await params).org, "write");
  const { file, save, likely, columns } = await readJson(request, 1_100_000); // Room for the quote marks and line ends that JSON doubles.
  return save === true ? reply(await importCsv(member, file, likely === true, columns), 201) : reply(await previewImport(member, file, columns));
});
