import assert from "node:assert/strict";
import { before, test } from "node:test";
import { todayIn } from "../../lib/platform/bookings/days.ts";
import { agency } from "./bookings-helper.mjs";

let us;
before(async () => { us = await agency(); });

const move = (status, id, from, to, more) => us.send(status, "POST", `bookings/${id}/status`, { from, to, ...more });
/** "2027-01-01 1" for each live option, or the state when it isn't live. */
const options = async (id) => (await us.read(id)).options.map((o) => `${o.day.slice(5)} ${o.state === "live" ? o.rank : o.state}`);

test("status rules and history", async () => {
  const ada = await us.model("Ada");
  const id = await us.booking({});
  await move(409, id, "enquiry", "option");
  await us.send(200, "PUT", `bookings/${id}`, { title: "Shoot", starts_on: "2027-01-05" });
  await move(409, id, "enquiry", "confirmed");
  await us.send(201, "POST", `bookings/${id}/models`, { model: ada });
  await us.send(409, "POST", `bookings/${id}/models`, { model: ada });
  await move(409, id, "enquiry", "done");
  await move(400, id, "enquiry", "option", { until: "2020-01-01" });
  await move(200, id, "enquiry", "option", { until: "2027-01-03" });
  await move(409, id, "enquiry", "cancelled");
  await move(200, id, "option", "confirmed");
  await us.send(409, "DELETE", `bookings/${id}/models/${ada}`);
  await us.send(409, "PUT", `bookings/${id}`, { title: "Shoot" });
  await move(200, id, "confirmed", "cancelled", { reason: "Weather" });
  await move(200, id, "cancelled", "enquiry");
  const { history } = await us.read(id);
  assert.deepEqual(history.map((h) => h.action), ["Moved to enquiry", "Moved to cancelled", "Moved to confirmed", "Moved to option", "Added a model", "Changed the details", "Added the booking"]);
  assert.equal(history[1].detail, "Weather");
});

test("options queue up for each model and day, and move up", async () => {
  const bea = await us.model("Bea");
  const first = await us.booking({ title: "One", starts_on: "2027-02-01", ends_on: "2027-02-02" }, [bea], "option");
  const second = await us.booking({ title: "Two", starts_on: "2027-02-02", ends_on: "2027-02-03" }, [bea], "option");
  const third = await us.booking({ title: "Three", starts_on: "2027-02-02" }, [bea], "option");
  assert.deepEqual([await options(first), await options(second), await options(third)], [["02-01 1", "02-02 1"], ["02-02 2", "02-03 1"], ["02-02 3"]]);

  await us.send(200, "DELETE", `bookings/${first}/options`, { model: bea, from: "2027-02-02", to: "2027-02-02" });
  assert.deepEqual([await options(first), await options(second), await options(third)], [["02-01 1", "02-02 released"], ["02-02 1", "02-03 1"], ["02-02 2"]]);
  const [told] = (await us.read(second)).history;
  assert.deepEqual([told.action, told.detail], ["Option moved up", "Bea, 1 day"]);

  await us.send(200, "POST", `bookings/${first}/options`, { model: bea, from: "2027-02-02", to: "2027-02-02" });
  assert.deepEqual(await options(first), ["02-01 1", "02-02 3"], "back of the queue");
  await us.send(200, "DELETE", `bookings/${second}`);
  assert.deepEqual([await options(third), await options(first)], [["02-02 1"], ["02-01 1", "02-02 2"]]);
  await us.send(200, "PUT", `bookings/${third}`, { title: "Three", starts_on: "2027-02-04" });
  assert.deepEqual([await options(third), await options(first)], [["02-04 1"], ["02-01 1", "02-02 1"]], "options follow the dates");
  await us.send(409, "DELETE", `bookings/${first}/models/${bea}`);
  await move(200, first, "option", "confirmed");
  assert.deepEqual(await options(first), []);
});

test("an option that runs out loses its place", async () => {
  // Changing the workspace's timezone from the last to the first place to see a new day makes "today" pass.
  const me = await agency();
  const timezone = (zone) => me.send(200, "PUT", "team/settings", { name: "T", currency: "GBP", timezone: zone });
  const read = async (id) => (await me.read(id)).options.map((o) => (o.state === "live" ? o.rank : o.state));
  await timezone("Pacific/Pago_Pago");
  const cat = await me.model("Cat");
  const first = await me.booking({ starts_on: "2027-02-01" }, [cat], "option");
  const second = await me.booking({ starts_on: "2027-02-01" }, [cat], "option");
  await me.send(200, "PUT", `bookings/${first}/options`, { until: todayIn("Pacific/Pago_Pago") });
  assert.deepEqual([await read(first), await read(second)], [[1], [2]]);
  await timezone("Pacific/Kiritimati");
  assert.deepEqual([await read(first), await read(second)], [["expired"], [1]]);
  assert.equal((await me.send(200, "GET", "bookings?status=option")).bookings.filter((b) => b.expired).length, 1);
  await me.send(200, "PUT", `bookings/${first}/options`, { until: "2027-01-20" });
  assert.deepEqual([await read(first), await read(second)], [[2], [1]]);
});

test("a model can't be confirmed twice for the same day", async () => {
  const [dee, eve] = [await us.model("Dee"), await us.model("Eve")];
  const on = (title, starts_on, ends_on, models = [dee]) => us.booking({ title, starts_on, ends_on }, models, "option");
  const one = await on("One", "2027-04-01", "2027-04-03");
  const two = await on("Two", "2027-04-03", "2027-04-05");
  const free = await on("Free", "2027-04-04", "2027-04-04");
  await move(200, one, "option", "confirmed");
  assert.match((await move(409, two, "option", "confirmed")).error, /Dee is already confirmed for “One” on 1 Apr 2027 to 3 Apr 2027/);
  const after = await us.read(two);
  assert.deepEqual([after.status, after.clashes[0].title, after.history.some((h) => h.action === "Moved to confirmed")], ["option", "One", false], "nothing was saved");
  await move(200, free, "option", "confirmed");
  // The same rule holds when a confirmed booking's dates or models change.
  await us.send(409, "PUT", `bookings/${free}`, { title: "Free", starts_on: "2027-04-02" });
  assert.equal((await us.read(free)).starts_on, "2027-04-04");
  const other = await on("Other", "2027-04-02", "2027-04-02", [eve]);
  await move(200, other, "option", "confirmed");
  await us.send(409, "POST", `bookings/${other}/models`, { model: dee });
  assert.equal((await us.read(other)).models.length, 1);
  await move(200, one, "confirmed", "cancelled");
  await us.send(201, "POST", `bookings/${other}/models`, { model: dee });
});

test("many people confirming at once: only one booking wins", async () => {
  const fay = await us.model("Fay");
  const ids = await Promise.all(Array.from({ length: 5 }, () => us.booking({ starts_on: "2027-05-01" }, [fay], "option")));
  const answers = await Promise.all(ids.map((id) => us.call("POST", us.api(`bookings/${id}/status`), { from: "option", to: "confirmed" })));
  assert.deepEqual(answers.map((a) => a.status).sort(), [200, 409, 409, 409, 409]);
  assert.equal((await us.send(200, "GET", `bookings?model=${fay}&status=confirmed`)).total, 1);
});

test("an option can be put first by hand", async () => {
  const gia = await us.model("Gia");
  const [one, two, three] = [await us.booking({ title: "One", starts_on: "2027-06-01", ends_on: "2027-06-02" }, [gia], "option"), await us.booking({ title: "Two", starts_on: "2027-06-01" }, [gia], "option"), await us.booking({ title: "Three", starts_on: "2027-06-01" }, [gia], "option")];
  const span = { model: gia, from: "2027-06-01", to: "2027-06-01" };
  await us.send(200, "POST", `bookings/${three}/options/first`, span);
  assert.deepEqual([await options(three), await options(one), await options(two)], [["06-01 1"], ["06-01 2", "06-02 1"], ["06-01 3"]]);
  await us.send(200, "POST", `bookings/${two}/options/first`, span);
  assert.deepEqual([await options(two), await options(three), await options(one)], [["06-01 1"], ["06-01 2"], ["06-01 3", "06-02 1"]]);
  assert.equal((await us.read(one)).history[0].action, "Another option was put first");
  await us.send(200, "DELETE", `bookings/${one}/options`, span);
  await us.send(200, "POST", `bookings/${one}/options/first`, span);
  assert.deepEqual(await options(one), ["06-01 released", "06-02 1"], "a released option stays released");
  await us.send(409, "POST", `bookings/${await us.booking({})}/options/first`, span);
  await us.send(403, "POST", `bookings/${two}/options/first`, span, await us.person("viewer"));
  const other = await agency();
  await other.send(404, "POST", `bookings/${two}/options/first`, span);
});
