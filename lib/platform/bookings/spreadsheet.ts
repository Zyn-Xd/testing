import { writeCsv } from "../clients/csv";
import { can } from "../permissions";
import type { Member } from "../types";
import { exportLines } from "./queries";
import { statusNames } from "./status";
import type { Filters } from "./types";

/** Every booking that matches the list's filters, for a spreadsheet. The fees column is only there for people who may see money. */
export async function bookingsCsv(member: Member, filters: Filters) {
  const money = can(member.role, "money");
  const lines = await exportLines(member, filters);
  return writeCsv([
    ["Booking", "Status", "First day", "Last day", "Client", "Models", "Location", "Call time", ...(money ? [`Fees (${member.org.currency})`] : [])],
    ...lines.map((b) => [b.title, b.expired ? "Option ended" : statusNames[b.status], b.starts_on ?? "", b.ends_on ?? b.starts_on ?? "", b.client ?? "", b.models ?? "", b.location, b.call_time, ...(money ? [(b.fees ?? 0) / 100] : [])]),
  ]);
}
