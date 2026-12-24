import { importBookings, previewBookings } from "@/lib/platform/bookings/import";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

/** Without `save`, only says what would happen. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "write");
  const { file, save, likely, columns } = await readJson(request, 1_100_000); // Room for the quote marks and line ends that JSON doubles.
  return save === true ? reply(await importBookings(member, file, likely === true, columns), 201) : reply(await previewBookings(member, file, columns));
});
