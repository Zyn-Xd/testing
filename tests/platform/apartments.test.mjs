import assert from "node:assert/strict";
import { test } from "node:test";
import { nights, sleepers, stayText } from "../../lib/platform/apartments/nights.ts";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { visitor } from "./helper.mjs";

const today = todayIn("Europe/London");

test("nights are counted from arriving to leaving", () => {
  const stay = { from_on: "2027-03-27", until: "2027-03-30" }; // The clocks change in between.
  assert.deepEqual([nights(stay), stayText(stay)], [3, "27 Mar 2027 to 30 Mar 2027, 3 nights"]);
  assert.deepEqual(["2027-03-26", "2027-03-27", "2027-03-29", "2027-03-30"].map((night) => sleepers([stay], night).length), [0, 1, 1, 0]);
});

test("beds can't be given twice, and a stay is charged once to someone who knew the price", async () => {
  const [me, other] = [await agency(), await agency()];
  const [ada, bea, cleo] = [await me.model("Ada"), await me.model("Bea"), await me.model("Cleo")];
  const place = { name: "Canal Street", address: "1 Canal Street", beds: 2, night_price: 4_000, arriving: "Key at the desk", notes: "Landlord is Sam" };
  const { id } = await me.send(201, "POST", "apartments", place);
  const at = `apartments/${id}/stays`;
  const on = (by) => addDays(today, by);
  const stay = (status, model_id, from, until, part = {}, who = me) => who.send(status, "POST", at, { model_id, from_on: on(from), until: on(until), night_price: 4_000, told_on: "", ...part });
  const first = (await stay(201, ada, 0, 5)).id;
  await stay(201, bea, 3, 8);
  await stay(409, cleo, 4, 6);
  await stay(201, cleo, 5, 7); // Ada leaves that morning.
  await stay(409, ada, 4, 9);
  await stay(400, ada, 9, 9);
  await stay(400, ada, 9, 10, { told_on: on(2) });
  await stay(404, ada, 9, 10, {}, other);
  assert.deepEqual((await Promise.all([ada, bea, cleo].map((model_id) => me.call("POST", me.api(at), { model_id, from_on: on(20), until: on(22), night_price: 0, told_on: "" })))).map((r) => r.status).sort(), [201, 201, 409]);
  await me.send(409, "PUT", `apartments/${id}`, { ...place, beds: 1 });
  await me.send(409, "DELETE", `apartments/${id}`);

  // Bookers see who is where, not what it costs.
  const booker = await me.person("booker");
  await me.send(403, "POST", at, { model_id: ada }, booker);
  for (const path of ["apartments", `apartments/${id}`]) {
    const { status, data } = await booker("GET", me.page(path));
    assert.ok(status === 200 && data.includes("Ada") && !/£|Landlord|40\.00/.test(data), path);
  }
  const { apartments } = await me.send(200, "GET", "apartments", undefined, booker);
  assert.deepEqual([apartments[0].stays.length, "night_price" in apartments[0], "night_price" in apartments[0].stays[0], "notes" in apartments[0]], [1, false, false, false]);

  await me.send(409, "POST", `${at}/${first}`);
  assert.match((await me.call("GET", me.page("todo"))).data, /Stays without the price told/);
  await me.send(200, "PUT", `${at}/${first}`, { from_on: on(0), until: on(5), night_price: 4_000, told_on: today });
  await me.send(200, "PUT", `${at}/${first}`, { from_on: on(0), until: on(4), night_price: 4_500, told_on: today });
  await me.send(409, "POST", `${at}/${first}`); // The price changed, so they have to be told again.
  await me.send(200, "PUT", `${at}/${first}`, { from_on: on(0), until: on(4), night_price: 4_500, told_on: today });
  const tries = await Promise.all([1, 2, 3].map(() => me.call("POST", me.api(`${at}/${first}`))));
  assert.deepEqual(tries.map((t) => t.status).sort(), [201, 409, 409]);
  assert.match((await me.call("GET", me.page(`money/models/${ada}`))).data, /Stay at Canal Street[\s\S]*£180\.00/);
  await me.send(409, "DELETE", `${at}/${first}`);
  await other.send(404, "DELETE", `${at}/${first}`);
  await me.send(200, "DELETE", `money/charges/${tries.find((t) => t.status === 201).data.id}`);
  assert.equal((await other.call("GET", other.page(`apartments/${id}`))).status, 404);

  const { path } = await me.send(201, "POST", `models/${ada}/links`, { until: on(30) });
  const own = await expect(200, visitor(), "GET", path);
  assert.ok(own.includes("£45.00 a night, £180.00 in all") && own.includes("Key at the desk") && !own.includes("Landlord") && !own.includes("Bea"));
  await me.send(200, "DELETE", `${at}/${first}`);
});
