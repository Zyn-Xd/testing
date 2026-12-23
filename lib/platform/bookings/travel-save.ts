import { env } from "@/lib/server/env";
import { Refuse } from "@/lib/server/http";
import { getCore } from "../core";
import { day, type Input, items, object, oneOf, text } from "../input";
import { newId } from "../secrets";
import type { Member } from "../types";
import { daysBetween } from "./days";
import { readTimeText } from "./input";
import { saveChange } from "./save";
import { type Travel, travelKinds } from "./travel-words";

const MOST = 60;

function readTravel(input: Input): Travel {
  const kind = oneOf(input.kind, travelKinds, "The kind of travel");
  const starts_on = day(input.starts_on, "The day it starts")!;
  const ends_on = day(input.ends_on, "The day it ends", false);
  const starts_at = readTimeText(input.starts_at, "The time it starts");
  const ends_at = readTimeText(input.ends_at, "The time it ends");
  if (ends_on && (ends_on < starts_on || daysBetween(starts_on, ends_on) > 90)) throw new Refuse(400, "Travel has to end after it starts, within 90 days.");
  return {
    model_id: input.model_id ? text(input.model_id, "The model", 100) : null,
    kind, starts_on, starts_at, ends_on, ends_at,
    what: text(input.what, "The name of the journey or place", 200),
    place_from: text(input.place_from, "The first place", 200, false),
    place_to: kind === "stay" ? "" : text(input.place_to, "The second place", 200, false),
    reference: text(input.reference, "The reference", 100, false),
  };
}

/** Saves the whole list at once, like the schedule. */
export async function saveTravel(member: Member, jobId: string, value: unknown) {
  const orgId = member.org.id;
  const list = items(value, "travel lines", MOST).map(object).map(readTravel);
  const job = await getCore("jobs", orgId, jobId);
  const named = [...new Set(list.flatMap((line) => line.model_id ?? []))];
  const known = await env.DB.prepare("SELECT count(*) AS n FROM job_models WHERE job_id = ? AND org_id = ? AND model_id IN (SELECT value FROM json_each(?))").bind(job.id, orgId, JSON.stringify(named)).first<{ n: number }>();
  if (known?.n !== named.length) throw new Refuse(409, "Travel can only be for models on this booking.");
  await saveChange({
    member, job, action: "Changed the travel", detail: list.length === 1 ? "1 line" : `${list.length} lines`,
    statements: [
      env.DB.prepare("DELETE FROM booking_travel WHERE job_id = ? AND org_id = ?").bind(job.id, orgId),
      ...list.map((t) => env.DB.prepare("INSERT INTO booking_travel (id, org_id, job_id, model_id, kind, what, starts_on, starts_at, ends_on, ends_at, place_from, place_to, reference) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(newId(), orgId, job.id, t.model_id, t.kind, t.what, t.starts_on, t.starts_at, t.ends_on, t.ends_at, t.place_from, t.place_to, t.reference)),
    ],
  });
}
