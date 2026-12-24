import { env, type Statement } from "../../server/env";
import { Refuse } from "../../server/http";
import { readBooking } from "../bookings/input";
import { type Input, oneOf, text } from "../input";
import { newId } from "../secrets";
import { notify } from "../team/notify";
import type { AskKind, AskState } from "./ask-words";
import { clientBooking } from "./bookings";
import { clientPackages } from "./packages";
import type { ClientVisit } from "./visit";

/* What a client asks for from their account. The agency's side is in lib/platform/clients/asks.ts. Asking changes no booking: the agency does that. */

const MOST_WAITING = 20;
const ROWS = 100;
export type OwnAsk = { id: string; kind: AskKind; title: string; starts_on: string | null; ends_on: string | null; place: string; details: string; budget: string; state: AskState; reply: string; asked_by: string; job_id: string | null; created_at: number; answered_at: number | null };
const columns = "id, kind, title, starts_on, ends_on, place, details, budget, state, reply, asked_by, job_id, created_at, answered_at";

/** Everyone at the client sees what a colleague asked. The budget shows only to people who see money. */
export const ownAsks = async ({ org_id, client_id, user, money }: ClientVisit) =>
  (await env.DB.prepare(`SELECT ${columns.replace("budget", "CASE WHEN ?3 = 1 OR user_id = ?4 THEN budget ELSE '' END AS budget")} FROM client_asks WHERE org_id = ?1 AND client_id = ?2 ORDER BY state = 'waiting' DESC, created_at DESC, id LIMIT ${ROWS}`).bind(org_id, client_id, money, user.id).all<OwnAsk>()).results;

/** The question already open about a held booking. */
export const askAbout = ({ org_id, client_id }: ClientVisit, jobId: string) =>
  env.DB.prepare(`SELECT ${columns} FROM client_asks WHERE org_id = ? AND client_id = ? AND job_id = ? AND kind <> 'booking' ORDER BY created_at DESC, id LIMIT 1`).bind(org_id, client_id, jobId).first<OwnAsk>();

const news = { booking: "asks for a booking", confirm: "asks you to confirm", release: "no longer needs" } as const;
/** The client's id is in the address so these go if the client is erased. */
const tell = ({ org_id, client_id, name }: ClientVisit, kind: AskKind, title: string): Statement =>
  notify(org_id, { to: "write", text: `${name} ${news[kind]}: ${title}`, path: `clients/asks?client=${client_id}` });

export async function ask(visit: ClientVisit, input: Input) {
  const kind = oneOf(input.kind, ["booking", "confirm", "release"] as const, "What you’re asking");
  const row = kind === "booking" ? await readRequest(visit, input) : await readAbout(visit, input);
  const id = newId();
  try {
    const [made] = await env.DB.batch<{ id: string }>([
      env.DB.prepare(
        `INSERT INTO client_asks (id, org_id, client_id, user_id, asked_by, kind, job_id, package_id, title, starts_on, ends_on, place, details, budget, created_at)
         SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15 WHERE (SELECT count(*) FROM client_asks WHERE client_id = ?3 AND state = 'waiting') < ${MOST_WAITING}
           AND (?7 IS NULL OR EXISTS (SELECT 1 FROM jobs WHERE id = ?7 AND status = 'option')) RETURNING id`,
      ).bind(id, visit.org_id, visit.client_id, visit.user.id, visit.user.name, kind, row.job_id, row.package_id, row.title, row.starts_on, row.ends_on, row.place, row.details, row.budget, Date.now()),
    ]);
    if (!made.results.length) throw new Refuse(409, `${visit.org} can’t take this right now. The booking may have changed, or ${MOST_WAITING} things may already be waiting for an answer.`);
  } catch (error) {
    if (/UNIQUE constraint/i.test(String(error))) throw new Refuse(409, "Someone has already asked about this booking. Take that back first to ask something else.");
    throw error;
  }
  await tell(visit, kind, row.title).run();
  return id;
}

async function readRequest(visit: ClientVisit, input: Input) {
  const { title, starts_on, ends_on, location } = readBooking({ title: input.title, starts_on: input.starts_on, ends_on: input.ends_on, location: input.place });
  if (starts_on && starts_on < visit.today) throw new Refuse(400, "The first day is in the past.");
  const chosen = input.package_id || null;
  if (chosen && !(await clientPackages(visit)).some((one) => one.id === chosen)) throw new Refuse(404, "Those models aren’t here any more. Choose others, or leave it empty.");
  return { title, starts_on, ends_on, place: location, details: text(input.details, "The details", 3000, false), budget: text(input.budget, "The budget", 100, false), package_id: chosen as string | null, job_id: null };
}
async function readAbout(visit: ClientVisit, input: Input) {
  const booking = typeof input.job_id === "string" ? await clientBooking(visit, input.job_id) : null;
  if (!booking) throw new Refuse(404, "That booking isn’t here any more.");
  if (booking.status !== "option") throw new Refuse(409, "This isn’t being held any more. Reload the page to see where it stands.");
  return { title: booking.title, starts_on: booking.starts_on, ends_on: booking.ends_on, place: "", details: text(input.details, "The note", 500, false), budget: "", package_id: null, job_id: booking.id };
}

/** Anyone at the client can take a question back until it's answered. */
export async function takeBackAsk({ org_id, client_id }: ClientVisit, id: string) {
  const gone = await env.DB.prepare("DELETE FROM client_asks WHERE id = ? AND org_id = ? AND client_id = ? AND state = 'waiting' RETURNING id").bind(id, org_id, client_id).first();
  if (!gone) throw new Refuse(409, "This has been answered, so it can’t be taken back.");
}
