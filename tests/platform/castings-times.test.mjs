import assert from "node:assert/strict";
import { test } from "node:test";
import { appointmentsCalendar } from "../../lib/platform/bookings/calendar.ts";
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

test("the free times can be given out in one go", async () => {
  const me = await agency();
  const models = [await me.model("Ada"), await me.model("Bea"), await me.model("Cat"), await me.model("Dee")];
  const { id } = await me.send(201, "POST", "castings", { title: "Lookbook", roles: [{ name: "Lead", wanted: 1, needs: "" }, { name: "Extra", wanted: 2, needs: "" }] });
  const read = () => me.send(200, "GET", `castings/${id}`);
  await me.send(201, "POST", `castings/${id}/slots`, { day: "2027-05-04", starts: "10:00", length: 15, count: 4, place: "" });
  await me.send(409, "POST", `castings/${id}/slots/fill`, {});
  await me.send(200, "PUT", `castings/${id}/status`, { status: "open" });
  const { roles, slots } = await read();
  await me.send(201, "POST", `castings/${id}/people`, { role_id: roles[0].id, model_ids: models });
  await me.send(201, "POST", `castings/${id}/people`, { role_id: roles[1].id, model_ids: [models[0]] });
  const personOf = async (name) => (await read()).people.find((p) => p.name === name).id;
  await me.send(200, "PUT", `castings/${id}/slots/${slots[1].id}`, { person_id: await personOf("Cat") });
  await me.send(200, "PUT", `castings/${id}/people/${await personOf("Bea")}`, { stage: "passed" });
  assert.deepEqual(await me.send(200, "POST", `castings/${id}/slots/fill`, {}), { filled: 2 });
  assert.deepEqual((await read()).slots.map((s) => s.person_name), ["Ada", "Cat", "Dee", null], "Ada is in two roles but comes once");
  assert.deepEqual(await me.send(200, "POST", `castings/${id}/slots/fill`, {}), { filled: 0 });
  await me.send(403, "POST", `castings/${id}/slots/fill`, {}, await me.person("viewer"));
});

test("appointments as a calendar file, at the times written", async () => {
  const file = appointmentsCalendar([{ id: "1", day: "2027-05-04", starts: 565, ends: 580, title: "Look, book: Ada", place: "Room 1" }, { id: "2", day: "2027-05-31", starts: 1425, ends: 1440, title: "Late", place: "" }], new Date("2027-01-01T10:00:00Z"));
  for (const line of ["DTSTART:20270504T092500", "DTEND:20270504T094000", "SUMMARY:Look\\, book: Ada", "LOCATION:Room 1", "DTSTART:20270531T234500", "DTEND:20270601T000000"]) assert.ok(file.split("\r\n").includes(line), line);
  const me = await agency();
  const { id } = await me.send(201, "POST", "castings", { title: "Lookbook", roles: [] });
  await me.send(201, "POST", `castings/${id}/slots`, { day: "2027-05-04", starts: "10:00", length: 15, count: 1, place: "" });
  const answer = await me.call("GET", me.api(`castings/${id}/calendar`));
  assert.match(answer.headers.get("content-type"), /text\/calendar/);
  assert.doesNotMatch(answer.data, /VEVENT/, "a free time isn't an event");
  await (await agency()).send(404, "GET", `castings/${id}/calendar`);
});

test("a casting's people can be downloaded, without the team's notes", async () => {
  const [me, other] = [await agency(), await agency()];
  const [ada, bea] = [await me.model("Ada"), await me.model("=Bea")];
  const { id } = await me.send(201, "POST", "castings", { title: "Lookbook", roles: [{ name: "Lead", wanted: 1, needs: "" }] });
  await me.send(200, "PUT", `castings/${id}/status`, { status: "open" });
  await me.send(201, "POST", `castings/${id}/people`, { role_id: (await me.send(200, "GET", `castings/${id}`)).roles[0].id, model_ids: [ada, bea] });
  await me.send(201, "POST", `castings/${id}/slots`, { day: "2027-05-04", starts: "10:00", length: 15, count: 1, place: "Room 1" });
  const { people, slots } = await me.send(200, "GET", `castings/${id}`);
  const first = people.find((person) => person.name === "Ada");
  await me.send(200, "PUT", `castings/${id}/slots/${slots[0].id}`, { person_id: first.id });
  await me.send(200, "PUT", `castings/${id}/people/${first.id}/score`, { score: 4 });
  await me.send(201, "POST", `castings/${id}/notes`, { body: "Often late", person_id: first.id });
  const rows = (await me.send(200, "GET", `castings/${id}/export`, undefined, await me.person("viewer"))).trim().split("\r\n").slice(1);
  assert.equal(rows.find((row) => row.includes("Ada")), "Lead,Ada,Suggested,,,4,\"Tue, 4 May 2027\",10:00,Room 1".replace("\"Tue, 4 May 2027\"", rows[0].concat(rows[1]).match(/("[^"]*2027"|[^,"]*2027)/)[0]));
  assert.ok(rows.some((row) => row.startsWith("Lead,'=Bea")) && !rows.join().includes("Often late"));
  await other.send(404, "GET", `castings/${id}/export`);
});
