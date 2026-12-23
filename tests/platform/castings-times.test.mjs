import assert from "node:assert/strict";
import { test } from "node:test";
import { runningOrder } from "../../lib/platform/castings/times.ts";
import { agency, expect } from "./bookings-helper.mjs";

test("appointments are listed by day, then by room", () => {
  const slot = (day, place, id) => ({ day, place, id });
  const order = runningOrder([slot("2027-05-05", "Room 2", 1), slot("2027-05-04", "Room 1", 2), slot("2027-05-04", " room 1", 3), slot("2027-05-04", "", 4)]);
  assert.deepEqual(order.map(({ day, places }) => [day, places.map(({ place, slots }) => [place, slots.map((s) => s.id)])]), [["2027-05-04", [["", [4]], ["Room 1", [2, 3]]]], ["2027-05-05", [["Room 2", [1]]]]]);
});

test("the running order has names and roles, but no notes", async () => {
  const me = await agency();
  const ada = await me.model("Ada");
  const { id } = await me.send(201, "POST", "castings", { title: "Lookbook", roles: [{ name: "Lead", wanted: 1, needs: "" }] });
  const page = async (call = me.call, status = 200) => expect(status, call, "GET", me.page(`castings/${id}/times`));
  assert.match(await page(), /no appointments yet/);
  await me.send(201, "POST", `castings/${id}/slots`, { day: "2027-05-04", starts: "10:00", length: 15, count: 2, place: "Room 1" });
  await me.send(200, "PUT", `castings/${id}/status`, { status: "open" });
  const { roles, slots } = await me.send(200, "GET", `castings/${id}`);
  await me.send(201, "POST", `castings/${id}/people`, { role_id: roles[0].id, model_ids: [ada] });
  const person = (await me.send(200, "GET", `castings/${id}`)).people[0].id;
  await me.send(200, "PUT", `castings/${id}/slots/${slots[1].id}`, { person_id: person });
  await me.send(201, "POST", `castings/${id}/notes`, { body: "Often late", person_id: person });
  const html = await page(await me.person("viewer"));
  for (const text of ["Room 1", "Ada", "Lead", "Free"]) assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /Often late/);
  await page((await agency()).call, 404);
});
