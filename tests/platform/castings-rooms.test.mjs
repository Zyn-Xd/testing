import assert from "node:assert/strict";
import { test } from "node:test";
import { agency } from "./bookings-helper.mjs";

test("two rooms can run at once, but one room or one model can't", async () => {
  const me = await agency();
  const ada = await me.model("Ada");
  const { id } = await me.send(201, "POST", "castings", { title: "Lookbook", roles: [{ name: "Lead", wanted: 1, needs: "" }] });
  const add = (status, place, starts = "10:00") => me.send(status, "POST", `castings/${id}/slots`, { day: "2027-05-04", starts, length: 15, count: 2, place });
  await add(201, "Room 1");
  await add(201, "Room 2");
  await add(409, " room 1", "10:15");
  await add(201, "");
  await add(409, "");
  const read = async () => (await me.send(200, "GET", `castings/${id}`));
  const found = await read();
  const { slots, roles } = found;
  assert.deepEqual(slots.map((slot) => [slot.starts, slot.place]).slice(0, 3), [[600, ""], [600, "Room 1"], [600, "Room 2"]]);
  await me.send(200, "PUT", `castings/${id}/status`, { status: "open" });
  await me.send(201, "POST", `castings/${id}/people`, { role_id: roles[0].id, model_ids: [ada] });
  const person = (await read()).people[0].id;
  await me.send(200, "PUT", `castings/${id}/slots/${slots[1].id}`, { person_id: person });
  await me.send(409, "PUT", `castings/${id}/slots/${slots[2].id}`, { person_id: person });
});
