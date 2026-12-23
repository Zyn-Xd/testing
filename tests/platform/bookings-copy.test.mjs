import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "./clients-db.mjs";
import { agency } from "./bookings-helper.mjs";

test("a copy is a fresh enquiry on the new dates", async () => {
  const me = await agency();
  const [ada, bea, client] = [await me.model("Ada"), await me.model("Bea"), await me.client("Acme")];
  const id = await me.booking({ title: "Lookbook", client_id: client, starts_on: "2027-02-27", ends_on: "2027-03-01", location: "Pier", notes: "Bring tape" }, [ada, bea], "option");
  await me.send(200, "PUT", `bookings/${id}/schedule`, { items: [{ day: "2027-02-28", time: "09:00", what: "Hair", place: "Van" }] });
  await me.send(200, "PUT", `bookings/${id}/contacts`, { items: [{ name: "Sam", role: "Producer", phone: "1", email: "", show_details: true }] });
  sql("UPDATE job_models SET fee = 7000 WHERE job_id = ?", id);
  sql("UPDATE models SET status = 'archived' WHERE id = ?", bea);
  const copy = (await me.send(201, "POST", `bookings/${id}/copy`, { starts_on: "2027-05-10" })).id;
  const made = await me.read(copy);
  assert.deepEqual([made.title, made.status, made.starts_on, made.ends_on, made.client, made.location, made.notes, made.option_until], ["Lookbook", "enquiry", "2027-05-10", "2027-05-12", "Acme", "Pier", "Bring tape", null]);
  assert.deepEqual(made.models, [{ model_id: ada, name: "Ada", fee: 7000, answer: null, reply: null }], "an archived model isn't booked again");
  assert.deepEqual(made.schedule, [{ day: "2027-05-11", time: "09:00", what: "Hair", place: "Van" }]);
  assert.deepEqual([made.contacts.length, made.contacts[0].show_details, made.options.length, made.shares.length], [1, true, 0, 0]);
  const undated = await me.read((await me.send(201, "POST", `bookings/${id}/copy`, {})).id);
  assert.deepEqual([undated.starts_on, undated.ends_on, undated.schedule], [null, null, []]);
});

test("a booker can copy, but fees they can't see are left out", async () => {
  const me = await agency();
  const id = await me.booking({}, [await me.model("Ada")]);
  sql("UPDATE job_models SET fee = 7000 WHERE job_id = ?", id);
  const copy = (await me.send(201, "POST", `bookings/${id}/copy`, {}, await me.person("booker"))).id;
  assert.equal((await me.read(copy)).models[0].fee, 0);
  await me.send(403, "POST", `bookings/${id}/copy`, {}, await me.person("viewer"));
  await me.send(400, "POST", `bookings/${id}/copy`, { starts_on: "soon" });
  const other = await agency();
  await other.send(404, "POST", `bookings/${id}/copy`, {});
});
