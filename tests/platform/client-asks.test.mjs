import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { clientAccount } from "./client-helper.mjs";

const day = addDays(todayIn("Europe/London"), 10);

test("a request becomes one enquiry, with the models they said yes to", async () => {
  const me = await agency();
  const [ada, bea, acme, other] = [await me.model("Ada"), await me.model("Bea"), await me.client("Acme"), await me.client("Other")];
  const [cam, jo, stranger] = [await clientAccount(me, acme), await clientAccount(me, acme, { name: "Jo Client" }), await clientAccount(me, other)];
  const { id: set } = await me.send(201, "POST", "castings/packages", { title: "Faces", intro: "", client_id: acme, models: [{ model_id: ada, note: "" }, { model_id: bea, note: "" }] });
  const request = { kind: "booking", title: "Winter campaign", starts_on: day, place: "Leeds", budget: "About 4,000", details: "Two looks each", package_id: set };
  await cam.send(404, "POST", "asks", request);
  await me.send(200, "PUT", `castings/packages/${set}/show`, { shown: true });
  await cam.page(`models/${set}`);
  await cam.send(200, "PUT", `packages/${set}`, { model_id: ada, answer: "yes" });
  await cam.send(200, "PUT", `packages/${set}`, { model_id: bea, answer: "no" });
  await cam.send(400, "POST", "asks", { ...request, starts_on: "2020-01-01" });
  await cam.send(400, "POST", "asks", { ...request, title: "" });
  const { id } = await cam.send(201, "POST", "asks", request);
  assert.ok((await jo.page("requests")).includes("Winter campaign") && !(await jo.page("requests")).includes("About 4,000"), "a colleague sees the request but not the budget");
  await stranger.send(409, "DELETE", `asks/${id}`);
  assert.ok(!(await stranger.page("requests")).includes("Winter campaign"));
  assert.ok((await expect(200, me.call, "GET", me.page("todo"))).includes("Asked by clients"));
  assert.ok((await expect(200, me.call, "GET", me.page("clients/asks"))).includes("About 4,000"));
  const booker = await me.person("booker");
  const theirs = await expect(200, booker, "GET", me.page("clients/asks"));
  assert.ok(theirs.includes("Two looks each") && !theirs.includes("About 4,000"), "budgets are for people who see money");
  await me.send(403, "POST", `clients/asks/${id}`, {}, await me.person("viewer"));
  await expect(404, (await agency()).call, "GET", me.page("clients/asks"));
  const made = await Promise.all([1, 2, 3].map(() => me.call("POST", me.api(`clients/asks/${id}`), {})));
  assert.deepEqual(made.map((one) => one.status).sort(), [201, 409, 409]);
  const booking = await me.read(made.find((one) => one.status === 201).data.id);
  assert.deepEqual([booking.title, booking.status, booking.starts_on, booking.location, booking.models.map((m) => m.name).join()], ["Winter campaign", "enquiry", day, "Leeds", "Ada"]);
  assert.ok(booking.notes.includes("Cam Client") && booking.notes.includes("Two looks each") && !booking.notes.includes("4,000"));
  assert.ok((await cam.page()).includes("is working on it"));
  await cam.send(409, "DELETE", `asks/${id}`);
});

test("asking about held dates is settled by the booking itself", async () => {
  const me = await agency();
  const [ada, acme, other] = [await me.model("Ada"), await me.client("Acme"), await me.client("Other")];
  const [cam, stranger] = [await clientAccount(me, acme), await clientAccount(me, other)];
  const held = async (from) => me.booking({ title: `Shoot ${from}`, client_id: acme, starts_on: addDays(day, from) }, [ada], "option");
  const [yes, no, both] = [await held(1), await held(3), await held(5)];
  await stranger.send(404, "POST", "asks", { kind: "confirm", job_id: yes });
  await cam.send(201, "POST", "asks", { kind: "confirm", job_id: yes });
  await cam.send(409, "POST", "asks", { kind: "release", job_id: yes });
  assert.ok((await expect(200, me.call, "GET", me.page(`bookings/${yes}`))).includes("asks you to confirm this booking."));
  await me.send(200, "POST", `bookings/${yes}/status`, { from: "option", to: "confirmed" });
  await cam.send(201, "POST", "asks", { kind: "release", job_id: no });
  await me.send(200, "POST", `bookings/${no}/status`, { from: "option", to: "cancelled" });
  const { id } = await cam.send(201, "POST", "asks", { kind: "confirm", job_id: both });
  await me.send(409, "POST", `clients/asks/${id}`, {});
  await me.send(400, "PUT", `clients/asks/${id}`, { reply: "" });
  await me.send(200, "PUT", `clients/asks/${id}`, { reply: "Ada is ill that week." });
  await me.send(409, "PUT", `clients/asks/${id}`, { reply: "Again" });
  const page = await cam.page("requests");
  assert.ok(page.includes("Ada is ill that week.") && page.split(">Agreed<").length === 3);
  await cam.send(409, "POST", "asks", { kind: "confirm", job_id: yes });
  // They can ask again after a no, and take it back.
  const again = await cam.send(201, "POST", "asks", { kind: "release", job_id: both });
  await cam.send(200, "DELETE", `asks/${again.id}`);
  assert.ok((await cam.page(`bookings/${both}`)).includes("Ask to confirm"));
});

test("what a client asked moves with a merge and goes when they are erased", async () => {
  const me = await agency();
  const [acme, old] = [await me.client("Acme"), await me.client("Acme Ltd")];
  const cam = await clientAccount(me, old);
  await cam.send(201, "POST", "asks", { kind: "booking", title: "Before the merge" });
  await me.send(200, "POST", `clients/${acme}/merge`, { from: old });
  assert.ok((await expect(200, cam.call, "GET", `/client/${acme}/requests`)).includes("Before the merge"));
  assert.ok((await expect(200, me.call, "GET", me.page(`clients/asks?client=${acme}`))).includes("Before the merge"));
  await me.send(200, "PUT", `clients/${acme}/status`, { status: "archived" });
  await me.send(200, "POST", "erase", { kind: "clients", id: acme, password: "a long test password" });
  assert.deepEqual(sql("SELECT id FROM client_asks WHERE client_id = ?", acme), []);
  assert.ok(!(await expect(200, me.call, "GET", me.page("team/notices"))).includes("Before the merge"));
});
