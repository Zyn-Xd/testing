import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { addDays, todayIn } from "../bookings/days";
import { getCore } from "../core";
import { day, type Input, text, whole } from "../input";
import { change } from "../money/change";
import { logged } from "../orgs";
import { can } from "../permissions";
import { newId } from "../secrets";
import type { Member } from "../types";
import { nights, type Stay, stayText } from "./nights";

/* Model apartments. Everyone can see who is where. Prices, and every change, need the `money` permission, because a stay can be charged to the model. */

const MOST = 50;
const MOST_NIGHTS = 366;
const ROWS = 500;
export type Apartment = { id: string; name: string; address: string; beds: number; night_price?: number; arriving: string; notes?: string };

const placeColumns = (member: Member) => `id, name, address, beds, arriving${can(member.role, "money") ? ", night_price, notes" : ""}`;
const stayColumns = (member: Member) => `s.id, s.apartment_id, s.model_id, m.name, s.from_on, s.until, s.told_on, s.charge_id${can(member.role, "money") ? ", s.night_price" : ""}`;

/** Every place, with the stays that touch these days. */
export async function listApartments(member: Member, from: string, to: string) {
  const [places, stays] = await Promise.all([
    env.DB.prepare(`SELECT ${placeColumns(member)} FROM apartments WHERE org_id = ? ORDER BY name, id LIMIT ${MOST}`).bind(member.org.id).all<Apartment>(),
    env.DB.prepare(`SELECT ${stayColumns(member)} FROM apartment_stays s JOIN models m ON m.id = s.model_id WHERE s.org_id = ? AND s.from_on <= ? AND s.until > ? ORDER BY s.from_on, m.name`).bind(member.org.id, to, from).all<Stay>(),
  ]);
  return places.results.map((place) => ({ ...place, stays: stays.results.filter((stay) => stay.apartment_id === place.id) }));
}
export async function getApartment(member: Member, id: string) {
  const place = await env.DB.prepare(`SELECT ${placeColumns(member)} FROM apartments WHERE id = ? AND org_id = ?`).bind(id, member.org.id).first<Apartment>();
  if (!place) throw new Refuse(404, "That apartment doesn’t exist.");
  const { results } = await env.DB.prepare(`SELECT ${stayColumns(member)} FROM apartment_stays s JOIN models m ON m.id = s.model_id WHERE s.apartment_id = ? AND s.org_id = ? ORDER BY s.from_on DESC, m.name LIMIT ${ROWS}`).bind(id, member.org.id).all<Stay>();
  return { ...place, stays: results };
}

const readPlace = (input: Input) => [
  text(input.name, "The name", 120), text(input.address, "The address", 500, false), whole(input.beds, "The number of beds", 1, 50), whole(input.night_price, "The price for a night (in pence)", 0, 10_000_000),
  text(input.arriving, "How to get in", 1000, false), text(input.notes, "The notes", 2000, false),
];
export async function addApartment(member: Member, input: Input) {
  const values = readPlace(input);
  const count = await env.DB.prepare("SELECT count(*) AS n FROM apartments WHERE org_id = ?").bind(member.org.id).first<{ n: number }>();
  if ((count?.n ?? 0) >= MOST) throw new Refuse(409, `You can have up to ${MOST} apartments.`);
  const id = newId();
  await change([env.DB.prepare("INSERT INTO apartments (id, org_id, name, address, beds, night_price, arriving, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, member.org.id, ...values, Date.now()), logged(member, "added an apartment", String(values[0]), id)]);
  return id;
}
/** Stays already made keep their price. */
export async function saveApartment(member: Member, id: string, input: Input) {
  await getApartment(member, id);
  const values = readPlace(input);
  await change([env.DB.prepare("UPDATE apartments SET name = ?, address = ?, beds = ?, night_price = ?, arriving = ?, notes = ? WHERE id = ? AND org_id = ?").bind(...values, id, member.org.id), logged(member, "changed an apartment", String(values[0]), id)]);
}
export async function deleteApartment(member: Member, id: string) {
  const place = await getApartment(member, id);
  const today = todayIn(member.org.timezone);
  if (place.stays.some((stay) => stay.until > today)) throw new Refuse(409, "Someone is staying there, or will be. Move or delete those stays first.");
  await change([env.DB.prepare("DELETE FROM apartments WHERE id = ? AND org_id = ? AND NOT EXISTS (SELECT 1 FROM apartment_stays s WHERE s.apartment_id = apartments.id AND s.until > ?)").bind(id, member.org.id, today), logged(member, "deleted an apartment", place.name)]);
}

function readStay(member: Member, input: Input) {
  const [from_on, until] = [day(input.from_on, "The first night") as string, day(input.until, "The day they leave") as string];
  if (until <= from_on) throw new Refuse(400, "The day they leave should be after the first night.");
  if (nights({ from_on, until }) > MOST_NIGHTS) throw new Refuse(400, `A stay can be up to ${MOST_NIGHTS} nights.`);
  const told_on = day(input.told_on, "The day you told them the price", false);
  if (told_on && told_on > todayIn(member.org.timezone)) throw new Refuse(400, "The day you told them is in the future.");
  return [from_on, until, whole(input.night_price, "The price for a night (in pence)", 0, 10_000_000), told_on] as const;
}
async function getStay(member: Member, apartment: string, id: string) {
  const stay = await env.DB.prepare("SELECT s.id, s.model_id, m.name, s.from_on, s.until, s.night_price, s.told_on, s.charge_id, a.name AS place FROM apartment_stays s JOIN models m ON m.id = s.model_id JOIN apartments a ON a.id = s.apartment_id WHERE s.id = ? AND s.apartment_id = ? AND s.org_id = ?").bind(id, apartment, member.org.id).first<Stay & { night_price: number; place: string }>();
  if (!stay) throw new Refuse(404, "That stay doesn’t exist.");
  return stay;
}
const charged = () => new Refuse(409, "This stay has been charged to them. Delete the cost from what they’re owed first.");

export async function addStay(member: Member, apartment: string, input: Input) {
  const place = await getApartment(member, apartment);
  const model = await getCore("models", member.org.id, input.model_id);
  if (model.status === "archived") throw new Refuse(409, "This model is archived.");
  const values = readStay(member, input);
  const id = newId();
  await change([
    env.DB.prepare("INSERT INTO apartment_stays (id, org_id, apartment_id, model_id, from_on, until, night_price, told_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, member.org.id, place.id, model.id, ...values, Date.now()),
    logged(member, `gave a bed at ${place.name} to`, model.name, model.id),
  ]);
  return id;
}
export async function saveStay(member: Member, apartment: string, id: string, input: Input) {
  const stay = await getStay(member, apartment, id);
  const values = readStay(member, input);
  // Changing the price or the nights means the model has to be told again.
  const again = values[2] !== stay.night_price || values[0] !== stay.from_on || values[1] !== stay.until;
  const told = again && values[3] === stay.told_on ? null : values[3];
  const [saved] = await change([
    env.DB.prepare("UPDATE apartment_stays SET from_on = ?, until = ?, night_price = ?, told_on = ? WHERE id = ? AND org_id = ? AND charge_id IS NULL RETURNING id").bind(values[0], values[1], values[2], told, id, member.org.id),
    logged(member, `changed a stay at ${stay.place} for`, stay.name, stay.model_id),
  ]);
  if (!saved.results.length) throw charged();
}
export async function deleteStay(member: Member, apartment: string, id: string) {
  const stay = await getStay(member, apartment, id);
  if (stay.charge_id) throw charged();
  await change([env.DB.prepare("DELETE FROM apartment_stays WHERE id = ? AND org_id = ? AND charge_id IS NULL").bind(id, member.org.id), logged(member, `took off a stay at ${stay.place} for`, stay.name, stay.model_id)]);
}

/** Takes the whole stay off what the model is owed, once. They have to have been told the price before it began. */
export async function chargeStay(member: Member, apartment: string, id: string) {
  const stay = await getStay(member, apartment, id);
  if (!stay.night_price) throw new Refuse(409, "This stay is free.");
  if (!stay.told_on || stay.told_on > stay.from_on) throw new Refuse(409, "Only charge for a stay if they knew the price before it began. Note the day you told them.");
  const today = todayIn(member.org.timezone);
  if (stay.from_on > today) throw new Refuse(409, "This stay hasn’t begun yet.");
  const charge = newId();
  const [made] = await change([
    env.DB.prepare(
      `INSERT INTO money_charges (id, org_id, model_id, model_name, kind, what, amount, charged_on, created_at)
       SELECT ?1, s.org_id, s.model_id, ?2, 'cost', ?3, s.night_price * CAST(julianday(s.until) - julianday(s.from_on) AS INTEGER), ?4, ?5 FROM apartment_stays s WHERE s.id = ?6 AND s.org_id = ?7 AND s.charge_id IS NULL AND s.night_price > 0 AND s.from_on = ?8 AND s.until = ?9 RETURNING id`,
    ).bind(charge, stay.name, `Stay at ${stay.place}, ${stayText(stay)}`.slice(0, 200), today, Date.now(), id, member.org.id, stay.from_on, stay.until),
    env.DB.prepare("UPDATE apartment_stays SET charge_id = ?1 WHERE id = ?2 AND org_id = ?3 AND charge_id IS NULL AND EXISTS (SELECT 1 FROM money_charges WHERE id = ?1)").bind(charge, id, member.org.id),
    logged(member, "charged a stay to", stay.name, stay.model_id),
  ]);
  if (!made.results.length) throw charged();
  return charge;
}

export type OwnStay = { id: string; place: string; address: string; arriving: string; from_on: string; until: string; night_price: number };
/** A model's own stays that aren't over, for their private page. The price is theirs to know. */
export const ownStays = async (orgId: string, modelId: string, today: string) =>
  (await env.DB.prepare("SELECT s.id, a.name AS place, a.address, a.arriving, s.from_on, s.until, s.night_price FROM apartment_stays s JOIN apartments a ON a.id = s.apartment_id WHERE s.org_id = ? AND s.model_id = ? AND s.until >= ? ORDER BY s.from_on LIMIT 20").bind(orgId, modelId, today).all<OwnStay>()).results;

/** The days shown at once on the chart. */
export const chartDays = (from: string) => Array.from({ length: 14 }, (_, i) => addDays(from, i));
