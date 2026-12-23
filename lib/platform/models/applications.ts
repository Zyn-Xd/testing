import type { Lang } from "@/lib/types";
import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { openCalls } from "../castings/calls";
import { day, email, type Input, oneOf, text, whole } from "../input";
import { logged } from "../orgs";
import { newId } from "../secrets";
import { notify } from "../team/notify";
import type { Member } from "../types";
import { type ApplicationStage, applicationStageNames, applicationStages } from "./application-stages";
import { MOST_MODELS } from "./profile";
import { adultIfBornBy, sizes, todayIn } from "./rules";

const PAGE = 20;
const MOST_KEPT = 5000;
export const ages = { min: 14, max: 30 };

export type ApplySettings = { open: boolean; youngest: number; intro_en: string; intro_fr: string };
export async function applySettings(orgId: string): Promise<ApplySettings> {
  const row = await env.DB.prepare("SELECT open, youngest, intro_en, intro_fr FROM application_settings WHERE org_id = ?").bind(orgId).first<Omit<ApplySettings, "open"> & { open: number }>();
  return row ? { ...row, open: row.open === 1 } : { open: false, youngest: 16, intro_en: "", intro_fr: "" };
}
export async function saveApplySettings(member: Member, input: Input) {
  const open = input.open === true;
  const values = [open ? 1 : 0, whole(input.youngest, "The youngest age", ages.min, ages.max), text(input.intro_en, "The introduction", 1000, false), text(input.intro_fr, "The French introduction", 1000, false)];
  await env.DB.batch([
    env.DB.prepare("INSERT OR REPLACE INTO application_settings (org_id, open, youngest, intro_en, intro_fr) VALUES (?, ?, ?, ?, ?)").bind(member.org.id, ...values),
    logged(member, open ? "opened the application form" : "closed the application form", ""),
  ]);
}

/** Someone born after this day is younger than `age` today. */
export const bornBy = (today: string, age: number) => `${Number(today.slice(0, 4)) - age}${today.slice(4)}`;

function webLink(value: unknown) {
  const link = text(value, "The link", 300, false);
  if (!link) return "";
  const full = /^[a-z]+:/i.test(link) ? link : `https://${link}`;
  if (!URL.canParse(full) || !/^https?:$/.test(new URL(full).protocol) || !new URL(full).hostname.includes(".")) throw new Refuse(400, "The link should be a web address, such as instagram.com/yourname.");
  return new URL(full).href;
}

/** Saves an application from the website. Under-18s must name a parent or guardian, and photos are never taken here. */
export async function apply(org: { id: string; timezone: string }, input: Input, lang: Lang) {
  const today = todayIn(org.timezone);
  const { open, youngest } = await applySettings(org.id);
  const role = text(input.role, "The role", 100, false);
  // A role on the website can be applied for even when the general form is closed.
  const [call] = role ? await openCalls(org.id, today, role) : [];
  if (role && !call) throw new Refuse(404, "This casting has closed.");
  if (!open && !call) throw new Refuse(404, "This agency isn’t taking applications now.");
  const bornOn = day(input.born_on, "Your date of birth")!;
  if (bornOn > today || bornOn < "1920-01-01") throw new Refuse(400, "Check your date of birth.");
  if (bornOn > bornBy(today, youngest)) throw new Refuse(400, `You need to be ${youngest} or older to apply here.`);
  const minor = bornOn > adultIfBornBy(today);
  const { min, max } = sizes[0];
  const height = input.height === "" || input.height === undefined ? null : Number(input.height);
  if (height !== null && !(height >= min && height <= max && Number.isInteger(height * 2))) throw new Refuse(400, `Your height should be from ${min} to ${max} cm.`);
  const name = text(input.name, "Your name", 80);
  const row = [
    newId(), org.id, name, email(input.email, "Your email address"), text(input.phone, "Your phone number", 40, false), text(input.city, "Your city", 80, false), bornOn, height, webLink(input.link), text(input.message, "Your message", 2000, false),
    minor ? text(input.guardian_name, "A parent or guardian’s name", 80) : "", minor ? email(input.guardian_email, "A parent or guardian’s email") : "", lang, Date.now(), call?.role_id ?? null, call?.title_en ?? "",
  ];
  const saved = await env.DB.prepare(
    `INSERT INTO applications (id, org_id, name, email, phone, city, born_on, height, link, message, guardian_name, guardian_email, lang, created_at, role_id, call_title)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16 WHERE (SELECT count(*) FROM applications WHERE org_id = ?2) < ?17 RETURNING id`,
  ).bind(...row, MOST_KEPT).first();
  if (!saved) throw new Refuse(503, "We can’t take more applications right now.");
  await notify(org.id, { kind: "applications", to: "write", text: call ? `${name} applied for ${call.title_en} from your website.` : `${name} applied to join from your website.`, path: "models/applications" }).run();
}

export const applicationStates = ["new", "accepted", "declined"] as const;
export type ApplicationState = (typeof applicationStates)[number];
export type Application = { id: string; name: string; email: string; phone: string; city: string; born_on: string; height: number | null; link: string; message: string; guardian_name: string; guardian_email: string; status: ApplicationState; model_id: string | null; created_at: number; minor: boolean; call_title: string; stage: ApplicationStage; meet_on: string | null; meet_at: string; meet_place: string; staff_note: string };

export async function listApplications({ org }: Member, status: ApplicationState, page: number, stage?: ApplicationStage) {
  const { results } = await env.DB.prepare("SELECT id, name, email, phone, city, born_on, height, link, message, guardian_name, guardian_email, status, model_id, created_at, call_title, stage, meet_on, meet_at, meet_place, staff_note, born_on > ?1 AS minor FROM applications WHERE org_id = ?2 AND status = ?3 AND (?6 IS NULL OR stage = ?6) ORDER BY CASE WHEN ?6 = 'meeting' THEN meet_on END, created_at DESC, id LIMIT ?4 OFFSET ?5")
    .bind(adultIfBornBy(todayIn(org.timezone)), org.id, status, PAGE + 1, (page - 1) * PAGE, stage ?? null).all<Omit<Application, "minor"> & { minor: number }>();
  return { applications: results.slice(0, PAGE).map((row): Application => ({ ...row, minor: row.minor === 1 })), more: results.length > PAGE };
}
async function getApplication(orgId: string, id: string) {
  const row = await env.DB.prepare("SELECT * FROM applications WHERE id = ? AND org_id = ?").bind(id, orgId).first<Application>();
  if (!row) throw new Refuse(404, "That application doesn’t exist.");
  return row;
}

/** How many new applications are at each step. */
export async function stageCounts(orgId: string): Promise<Record<ApplicationStage, number>> {
  const { results } = await env.DB.prepare("SELECT stage, count(*) AS total FROM applications WHERE org_id = ? AND status = 'new' GROUP BY stage").bind(orgId).all<{ stage: ApplicationStage; total: number }>();
  return { "": 0, shortlist: 0, meeting: 0, ...Object.fromEntries(results.map((row) => [row.stage, row.total])) };
}

/** Moves a new application along and keeps the team's note. A meeting needs a day; leaving that step forgets it. */
export async function saveProgress(member: Member, id: string, input: Input) {
  const found = await getApplication(member.org.id, id);
  if (found.status !== "new") throw new Refuse(409, "This application has already been answered. Put it back first.");
  const stage = oneOf(input.stage, applicationStages, "The step");
  const meeting = stage === "meeting";
  const at = meeting ? text(input.meet_at, "The time", 5, false) : "";
  if (at && !/^([01]\d|2[0-3]):[0-5]\d$/.test(at)) throw new Refuse(400, "The time should look like 14:30.");
  const values = [stage, meeting ? day(input.meet_on, "The day of the meeting") : null, at, meeting ? text(input.meet_place, "The place", 200, false) : "", text(input.staff_note, "The note", 2000, false)];
  const [saved] = await env.DB.batch([
    env.DB.prepare("UPDATE applications SET stage = ?, meet_on = ?, meet_at = ?, meet_place = ?, staff_note = ? WHERE id = ? AND org_id = ? AND status = 'new' RETURNING id").bind(...values, id, member.org.id),
    ...(stage === found.stage ? [] : [logged(member, `moved to “${applicationStageNames[stage]}” the application from`, found.name)]),
  ]);
  if (!saved.results.length) throw new Refuse(409, "Someone else has just answered this application.");
}

/** Accepting makes a model with what they wrote. Nothing goes on the website by itself. */
export async function answerApplication(member: Member, id: string, input: Input) {
  const status = oneOf(input.status, applicationStates, "The answer");
  const { org } = member;
  const found = await getApplication(org.id, id);
  if (found.status === "accepted") throw new Refuse(409, "This person is already a model here.");
  if (status !== "accepted") {
    await env.DB.batch([
      env.DB.prepare("UPDATE applications SET status = ? WHERE id = ? AND org_id = ? AND status <> 'accepted'").bind(status, id, org.id),
      logged(member, status === "declined" ? "declined an application from" : "put back an application from", found.name),
    ]);
    return {};
  }
  const count = await env.DB.prepare("SELECT count(*) AS total FROM models WHERE org_id = ?").bind(org.id).first<{ total: number }>();
  if ((count?.total ?? 0) >= MOST_MODELS) throw new Refuse(409, `A workspace can have up to ${MOST_MODELS} models.`);
  const model = newId();
  const now = Date.now();
  const notes = [found.message, found.link && `Link: ${found.link}`, found.guardian_name && `Parent or guardian: ${found.guardian_name}, ${found.guardian_email}`, found.staff_note && `From the application: ${found.staff_note}`].filter(Boolean).join("\n\n");
  // The model is only made while the application is still open, so two people accepting at once make one.
  const mine = "WHERE EXISTS (SELECT 1 FROM applications WHERE id = ? AND model_id = ?)";
  await env.DB.batch([
    env.DB.prepare("INSERT INTO models (id, org_id, name, email, created_at, updated_at) SELECT ?1, org_id, name, email, ?2, ?2 FROM applications WHERE id = ?3 AND org_id = ?4 AND status <> 'accepted'").bind(model, now, id, org.id),
    env.DB.prepare("UPDATE applications SET status = 'accepted', model_id = ? WHERE id = ? AND org_id = ? AND status <> 'accepted'").bind(model, id, org.id),
    env.DB.prepare(`INSERT INTO model_details (model_id, org_id, phone, born_on, city, notes) SELECT ?, ?, ?, ?, ?, ? ${mine}`).bind(model, org.id, found.phone, found.born_on, found.city, notes, id, model),
    ...(found.height === null ? [] : [env.DB.prepare(`INSERT INTO model_measurements (model_id, org_id, taken_on, height) SELECT ?, ?, ?, ? ${mine}`).bind(model, org.id, todayIn(org.timezone), found.height, id, model)]),
    // Someone who applied for a role is put forward for it, unless the casting has closed meanwhile.
    env.DB.prepare(`INSERT INTO casting_people (id, org_id, casting_id, role_id, model_id, created_at, updated_at) SELECT ?, r.org_id, r.casting_id, r.id, a.model_id, ?, ? FROM applications a JOIN casting_roles r ON r.id = a.role_id AND r.org_id = a.org_id JOIN castings c ON c.id = r.casting_id AND c.status <> 'closed' WHERE a.id = ? AND a.model_id = ?`).bind(newId(), now, now, id, model),
    logged(member, "accepted an application from", found.name, model),
  ]);
  const after = await getApplication(org.id, id);
  if (after.model_id !== model) throw new Refuse(409, "Someone else has just accepted this person.");
  return { model };
}
export async function deleteApplication(member: Member, id: string) {
  const found = await getApplication(member.org.id, id);
  await env.DB.batch([env.DB.prepare("DELETE FROM applications WHERE id = ? AND org_id = ?").bind(id, member.org.id), logged(member, "deleted an application from", found.name)]);
}
