import { env } from "../../server/env";
import { daysBetween } from "../bookings/days";
import type { Booking } from "../bookings/types";
import { can } from "../permissions";
import type { Member } from "../types";
import { waitingHours } from "./sent-hours";

export type Missing = { key: string; text: string; link: string; path: string };

/** What a finished booking still lacks, or null while it isn't over. Each person only hears about what they may see and do something about. */
export async function wrapUp(member: Member, booking: Booking, today: string): Promise<Missing[] | null> {
  const { org, role } = member;
  const { starts_on, ends_on, status, id } = booking;
  if (!starts_on || (ends_on ?? starts_on) >= today || (status !== "confirmed" && status !== "done")) return null;
  const [canWrite, canMoney] = [can(role, "write"), can(role, "money")];
  const [noted, sent, files, bill] = await Promise.all([
    env.DB.prepare("SELECT h.model_id, count(*) AS n FROM job_hours h WHERE h.job_id = ? AND h.org_id = ? GROUP BY h.model_id").bind(id, org.id).all<{ model_id: string; n: number }>(),
    canWrite ? waitingHours(org.id, id) : 0,
    canWrite ? env.DB.prepare("SELECT count(*) AS n FROM files WHERE org_id = ? AND job_id = ? AND money <= ?").bind(org.id, id, canMoney ? 1 : 0).first<{ n: number }>() : null,
    // An invoice for overtime alone doesn't mean the job itself was billed.
    canMoney
      ? env.DB.prepare(
          `SELECT coalesce((SELECT sum(fee) FROM job_models WHERE job_id = ?1 AND org_id = ?2), 0) AS fees,
             EXISTS (SELECT 1 FROM money_documents d WHERE d.org_id = ?2 AND d.kind = 'invoice' AND d.state <> 'void' AND (d.job_id = ?1 OR d.from_job_id = ?1) AND d.id NOT IN (SELECT invoice_id FROM job_hour_rules WHERE job_id = ?1 AND invoice_id IS NOT NULL)) AS billed`,
        ).bind(id, org.id).first<{ fees: number; billed: number }>()
      : null,
  ]);
  const base = `bookings/${id}`;
  const days = daysBetween(starts_on, ends_on ?? starts_on) + 1;
  const count = new Map(noted.results.map((row) => [row.model_id, row.n]));
  const short = booking.models.filter((model) => (count.get(model.model_id) ?? 0) < days);
  const names = short.map((model) => (days === 1 ? model.name : `${model.name} (${count.get(model.model_id) ?? 0} of ${days} days)`)).join(", ");
  const missing: (Missing | false)[] = [
    status === "confirmed" && { key: "done", text: "It’s still confirmed. Mark it as done once you’re happy with it.", link: "", path: "" },
    sent > 0 && { key: "sent", text: sent === 1 ? "A model sent hours for a day, and nobody has answered." : `Models sent hours for ${sent} days, and nobody has answered.`, link: "Look at them", path: "bookings/hours" },
    short.length > 0 && { key: "hours", text: `No hours noted for ${names}.`, link: "Hours", path: `${base}/hours` },
    bill !== null && bill.billed === 0 && (bill.fees > 0
      ? { key: "invoice", text: "It has fees and no invoice yet.", link: "Start an invoice", path: "money/invoices/new" }
      : { key: "fees", text: "It has no invoice, and no fees to make one from.", link: "", path: "" }),
    canWrite && !booking.usage_until && { key: "usage", text: "No last day of use, so nothing will remind you when the client’s rights end.", link: "Add it", path: `${base}/edit` },
    files !== null && files.n === 0 && { key: "files", text: "No files yet, such as a signed release.", link: "Add one", path: `${base}#files` },
  ];
  return missing.filter((one) => one !== false);
}
