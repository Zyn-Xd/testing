import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { agency } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";

const today = todayIn("Europe/London");
const page = async (me, call = me.call) => {
  const answer = await call("GET", me.page("todo"));
  assert.equal(answer.status, 200);
  return answer.data;
};
const titles = ["Overdue invoices", "Options running out", "Bookings to mark as done", "Done but not invoiced", "Client tasks due", "Models without a date of birth"];

test("a new workspace has nothing waiting", async () => {
  assert.match(await page(await agency()), /Nothing is waiting/);
});

test("everything late or due shows once, and only to those who may see it", async () => {
  const me = await agency();
  const [ada, client] = [await me.model("Ada"), await me.client("Acme")];
  const make = (title, day, status) => me.booking({ title, client_id: client, starts_on: day, ends_on: day }, [ada], status);
  const option = await make("Soon option", addDays(today, 20), "option");
  await make("Calm option", addDays(today, 21), "option");
  await make("Old shoot", addDays(today, -4), "confirmed");
  const done = await make("Unbilled shoot", addDays(today, -9), "confirmed");
  await me.send(200, "POST", `bookings/${done}/status`, { from: "confirmed", to: "done" });
  sql("UPDATE booking_details SET option_until = ? WHERE job_id = ?", addDays(today, 2), option);
  sql("UPDATE job_models SET fee = 50000 WHERE job_id = ?", done);
  await me.send(201, "POST", `clients/${client}/tasks`, { title: "Ring them back", due_on: today, assignee_id: "" });
  await me.send(201, "POST", `clients/${client}/tasks`, { title: "Much later", due_on: addDays(today, 9), assignee_id: "" });
  const invoice = (await me.send(201, "POST", "money/documents", { kind: "invoice", client_id: client, lines: [{ description: "Day", quantity: 100, unit_price: 5000, tax_rate: 0, model_id: null, commission: 0, expense_id: null }] })).id;
  await me.send(201, "POST", `money/documents/${invoice}/issue`, { version: 1 });
  assert.doesNotMatch(await page(me), /Overdue invoices/, "a new invoice isn't late");
  const html = await page(me);
  for (const title of titles.slice(1)) assert.ok(html.includes(title), title);
  for (const name of ["Soon option", "Old shoot", "Unbilled shoot", "Ring them back", "Ada"]) assert.ok(html.includes(name), name);
  for (const name of ["Calm option", "Much later"]) assert.ok(!html.includes(name), name);
  const viewer = await page(me, await me.person("viewer"));
  for (const title of ["Done but not invoiced", "Bookings to mark as done", "Models without a date of birth"]) assert.ok(!viewer.includes(title), title);
  assert.ok(viewer.includes("Soon option"));
});

test("usage that is about to end waits on To do, for real bookings only", async () => {
  const me = await agency();
  const [ada, client] = [await me.model("Ada"), await me.client("Acme")];
  const shoot = { client_id: client, starts_on: addDays(today, -40), ends_on: addDays(today, -40) };
  await me.send(400, "POST", "bookings", { title: "Backwards", ...shoot, usage_until: addDays(today, -41) });
  const id = await me.booking({ title: "Poster shoot", ...shoot, usage_until: addDays(today, 10) }, [ada], "confirmed");
  await me.booking({ title: "Only asked", ...shoot, usage_until: addDays(today, 10) });
  await me.booking({ title: "Long ago", ...shoot, starts_on: addDays(today, -80), ends_on: addDays(today, -80), usage_until: addDays(today, -31) }, [ada], "confirmed");
  const list = (await page(me)).split("Usage ending")[1].split("</section>")[0];
  assert.ok(list.includes("Poster shoot") && !list.includes("Only asked"));
  assert.equal((await me.read(id)).usage_until, addDays(today, 10));
  const { id: copy } = await me.send(201, "POST", `bookings/${id}/copy`, { starts_on: "" });
  assert.equal((await me.read(copy)).usage_until, null, "a copy is a new agreement");
});

test("casting deadlines wait on To do while the casting is open", async () => {
  const me = await agency();
  const make = async (title, days, open = true) => {
    const { id } = await me.send(201, "POST", "castings", { title, deadline: addDays(today, days), roles: [{ name: "Lead", wanted: 1, needs: "" }] });
    if (open) await me.send(200, "PUT", `castings/${id}/status`, { status: "open" });
    return id;
  };
  const late = await make("Late casting", -2);
  await make("Near casting", 5);
  await make("Far casting", 6);
  await make("Draft casting", 1, false);
  const shown = async () => { const html = await page(me); return ["Late casting", "Near casting", "Far casting", "Draft casting"].filter((title) => html.includes(title)); };
  assert.deepEqual(await shown(), ["Late casting", "Near casting"]);
  await me.send(200, "PUT", `castings/${late}/status`, { status: "closed" });
  assert.deepEqual(await shown(), ["Near casting"]);
});

test("a model turning 18 is on To do for the month before", async () => {
  const me = await agency();
  const born = (days) => { const day = addDays(today, days); return `${Number(day.slice(0, 4)) - 18}${day.slice(4)}`; };
  for (const [name, days] of [["Nora Near", 10], ["Tess Today", 0], ["Fay Far", 40], ["Pia Past", -5]]) await me.send(201, "POST", "models", { name, bornOn: born(days) });
  const list = (await page(me)).split("Models turning 18")[1].split("</section>")[0];
  assert.deepEqual(["Nora Near", "Tess Today", "Fay Far", "Pia Past"].filter((name) => list.includes(name)), ["Nora Near", "Tess Today"]);
  assert.ok(!(await page(me, await me.person("viewer"))).includes("Models turning 18"), "ages are for people who change records");
});
