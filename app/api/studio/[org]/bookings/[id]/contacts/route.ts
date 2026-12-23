import { readContacts } from "@/lib/platform/bookings/input";
import { saveChange } from "@/lib/platform/bookings/save";
import { getCore } from "@/lib/platform/core";
import { newId } from "@/lib/platform/secrets";
import { requireMember } from "@/lib/platform/session";
import { env } from "@/lib/server/env";
import { readJson, reply, route } from "@/lib/server/http";

/** Saves all the contacts at once, in the order they were sent. */
export const PUT = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  const contacts = readContacts((await readJson(request, 40_000)).items);
  const job = await getCore("jobs", member.org.id, id);
  await saveChange({
    member, job, action: "Changed the contacts", detail: contacts.map((contact) => contact.name).join(", "),
    statements: [
      env.DB.prepare("DELETE FROM booking_contacts WHERE job_id = ? AND org_id = ?").bind(job.id, member.org.id),
      ...contacts.map((c, i) => env.DB.prepare("INSERT INTO booking_contacts (id, org_id, job_id, position, name, role, phone, email, show_details) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(newId(), member.org.id, job.id, i, c.name, c.role, c.phone, c.email, Number(c.show_details))),
    ],
  });
  return reply({ ok: true });
});
