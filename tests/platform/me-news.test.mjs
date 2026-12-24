import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, shortDay, todayIn } from "../../lib/platform/bookings/days.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { account } from "./me-helper.mjs";

const today = todayIn("Europe/London");
const news = (model) => sql("SELECT text FROM model_news WHERE model_id = ? ORDER BY created_at, rowid", model).map((row) => row.text);

test("a model is told once about each step of a job, and nothing about an enquiry", async () => {
  const me = await agency();
  const [ada, bea] = [await me.model("Ada"), await me.model("Bea")];
  await account(me, ada);
  const [day, later] = [addDays(today, 10), addDays(today, 12)];
  const id = await me.booking({ title: "Coat shoot", starts_on: day }, [ada, bea]);
  assert.deepEqual(news(ada), []);
  const move = (from, to) => me.send(200, "POST", `bookings/${id}/status`, { from, to });
  await move("enquiry", "option");
  await move("option", "confirmed");
  await me.send(200, "PUT", `bookings/${id}`, { title: "Coat shoot", starts_on: later });
  await me.send(200, "PUT", `bookings/${id}`, { title: "Coat shoot", starts_on: later, location: "Studio" });
  await move("confirmed", "cancelled");
  assert.deepEqual(news(ada), [`On hold: Coat shoot, ${shortDay(day)}`, `Confirmed: Coat shoot, ${shortDay(day)}`, `Confirmed: Coat shoot, ${shortDay(later)}`, "Coat shoot isn’t going ahead for you."]);
  assert.deepEqual(news(bea), [], "she has no account");
});

test("news is there for castings and appointments, and stands out until it's seen", async () => {
  const me = await agency();
  const ada = await me.model("Ada");
  const mine = await account(me, ada);
  const { id: casting } = await me.send(201, "POST", "castings", { title: "Shoe advert", roles: [{ name: "Lead", wanted: 1, needs: "" }] });
  await me.send(200, "PUT", `castings/${casting}/status`, { status: "open" });
  const [{ id: role }] = sql("SELECT id FROM casting_roles WHERE casting_id = ?", casting);
  sql("INSERT INTO casting_people (id, org_id, casting_id, role_id, model_id, stage, created_at, updated_at) SELECT 'p-' || ?1, org_id, ?1, ?2, ?3, 'suggested', 1, 1 FROM castings WHERE id = ?1", casting, role, ada);
  const invited = await me.call("POST", me.api(`castings/${casting}/invites`), { people: [`p-${casting}`] });
  assert.ok(invited.status < 300, JSON.stringify(invited.data));
  await me.send(201, "POST", "appointments", { kind: "fitting", day: addDays(today, 3), starts: "10:15", models: [ada] });
  assert.deepEqual(news(ada), ["You’re invited to a casting: Shoe advert", `Fitting on ${shortDay(addDays(today, 3))} at 10:15`]);
  const [{ id: fitting }] = sql("SELECT id FROM appointments WHERE model_id = ?", ada);
  const change = { kind: "fitting", day: addDays(today, 4), starts: "11:00", place: "Unit 2" };
  await me.send(200, "PUT", `appointments/${fitting}`, change);
  await me.send(200, "PUT", `appointments/${fitting}`, { ...change, feedback: "They liked her" });
  await me.send(200, "DELETE", `appointments/${fitting}`);
  assert.deepEqual(news(ada).slice(2), [`Changed: Fitting is now ${shortDay(addDays(today, 4))} at 11:00, Unit 2`, `Cancelled: Fitting on ${shortDay(addDays(today, 4))} at 11:00`]);
  const home = await mine.page();
  assert.ok(home.includes("What’s new") && home.includes("Shoe advert") && home.includes(">New<"));
  await mine.send(200, "POST", "seen", {});
  const again = await mine.page();
  assert.ok(again.includes("Shoe advert") && !again.includes(">New<"));
  const other = await agency();
  await expect(404, other.call, "POST", `/api/studio/me/${ada}/seen`, {});
});

test("a deleted booking is told, and one that's over isn't", async () => {
  const me = await agency();
  const ada = await me.model("Ada");
  await account(me, ada);
  const next = await me.booking({ title: "Hat shoot", starts_on: addDays(today, 5) }, [ada], "confirmed");
  const over = await me.booking({ title: "Old shoot", starts_on: addDays(today, -5) }, [ada], "confirmed");
  for (const id of [next, over]) await me.send(200, "DELETE", `bookings/${id}`);
  const told = news(ada);
  assert.ok(told.includes("Hat shoot isn’t going ahead for you.") && !told.includes("Old shoot isn’t going ahead for you."), told.join(" | "));
});
