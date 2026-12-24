import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { clientAccount } from "./client-helper.mjs";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";
import { account } from "./me-helper.mjs";

const today = todayIn("Europe/London");
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);

test("an invite works once, for its own address, and opens only that client", async () => {
  const me = await agency();
  const [acme, other] = [await me.client("Acme"), await me.client("Other")];
  const viewer = await me.person("viewer");
  await me.send(403, "POST", `clients/${acme}/accounts`, { email: "x@example.com" }, viewer);
  await me.send(403, "POST", `clients/${acme}/accounts`, { email: "x@example.com", money: true }, await me.person("booker"));
  const cam = await clientAccount(me, acme);
  assert.ok((await cam.page()).includes("Hello, Cam"));
  await expect(404, cam.call, "GET", `/client/${other}`);
  await expect(404, cam.call, "GET", me.page());
  await expect(404, visitor(), "POST", `/api${cam.path}/join`, { name: "Late", email: cam.email, password: "a long test password" });
  await expect(401, visitor(), "PUT", `/api/studio/as/${acme}/packages/x`, {});
  const { path } = await me.send(201, "POST", `clients/${acme}/accounts`, { email: `two-${me.handle}@example.com` });
  await expect(403, visitor(), "POST", `/api${path}/join`, { name: "Wrong", email: "wrong@example.com", password: "a long test password" });
  await expect(403, cam.call, "POST", `/api${path}`, {});
  const page = await expect(200, me.call, "GET", me.page(`clients/${acme}`));
  assert.ok(page.includes(cam.email) && page.includes("Last looked"));
  const { data } = await cam.call("GET", "/studio");
  assert.ok(!String(data).includes("Start another"), "they go to their own pages, not a workspace");
  await me.send(200, "PUT", `clients/${acme}/status`, { status: "archived" });
  await cam.page("", 404);
  await me.send(200, "PUT", `clients/${acme}/status`, { status: "active" });
  const { id } = sql("SELECT user_id AS id FROM client_accounts WHERE client_id = ?", acme)[0];
  await me.send(200, "DELETE", `clients/${acme}/accounts/${id}`);
  await cam.page("", 404);
});

test("a client sees their own options and bookings, without the agency's side", async () => {
  const me = await agency();
  const [ada, acme, other] = [await me.model("Ada"), await me.client("Acme"), await me.client("Other")];
  const cam = await clientAccount(me, acme);
  const make = (title, client_id, status, rest = {}) => me.booking({ title, client_id, starts_on: addDays(today, 5), notes: "Secret note", sheet_notes: "For the model", ...rest }, [ada], status);
  const held = await make("Held shoot", acme, "option");
  const asked = await make("Only asked", acme);
  const theirs = await make("Someone else’s", other, "confirmed", { starts_on: addDays(today, 9) });
  const dropped = await make("Never agreed", acme, undefined, { starts_on: addDays(today, 12) });
  await me.send(200, "POST", `bookings/${dropped}/status`, { from: "enquiry", to: "cancelled" });
  const list = await cam.page("bookings");
  assert.ok(list.includes("Held shoot") && list.includes("On hold for you") && list.includes("Ada"));
  for (const text of ["Only asked", "Someone else’s", "Never agreed"]) assert.ok(!list.includes(text), text);
  const page = await cam.page(`bookings/${held}`);
  assert.ok(page.includes("Ada") && !page.includes("Secret note") && !page.includes("For the model"));
  for (const id of [asked, theirs, dropped]) await cam.page(`bookings/${id}`, 404);
  await cam.send(404, "GET", `bookings/${theirs}`);
  assert.ok((await cam.send(200, "GET", `bookings/${held}`)).includes("BEGIN:VCALENDAR"));
  await me.send(200, "POST", `bookings/${held}/status`, { from: "option", to: "cancelled" });
  assert.ok((await cam.page("bookings")).includes("Cancelled"), "they knew about this one, so they hear that it's off");
});

test("a package shows only when the agency says so, and each person answers for themselves", async () => {
  const me = await agency();
  const [ada, bea, acme, other] = [await me.model("Ada"), await me.model("Bea"), await me.client("Acme"), await me.client("Other")];
  const form = new FormData();
  form.set("book", "portfolio");
  for (const size of ["big", "small"]) form.set(size, new Blob([jpeg]), "a.jpg");
  const { id: photo } = await me.send(201, "POST", `models/${ada}/photos`, form);
  const [cam, jo, stranger] = [await clientAccount(me, acme), await clientAccount(me, acme, { name: "Jo Client" }), await clientAccount(me, other)];
  const fields = { title: "Autumn faces", intro: "Six we like", client_id: acme, models: [{ model_id: ada, note: "Free all week" }] };
  const { id } = await me.send(201, "POST", "castings/packages", fields);
  await cam.page(`models/${id}`, 404);
  await cam.send(404, "PUT", `packages/${id}`, { model_id: ada, answer: "yes" });
  await cam.send(404, "GET", `packages/${id}/photos/${photo}`);
  await me.send(403, "PUT", `castings/packages/${id}/show`, { shown: true }, await me.person("viewer"));
  await me.send(200, "PUT", `castings/packages/${id}/show`, { shown: true });
  assert.ok((await cam.page()).includes("Autumn faces"));
  const page = await cam.page(`models/${id}`);
  assert.ok(page.includes("Free all week") && page.includes(photo));
  await cam.send(200, "GET", `packages/${id}/photos/${photo}?size=small`);
  await cam.send(200, "PUT", `packages/${id}`, { model_id: ada, answer: "yes", comment: "Love her" });
  await cam.send(404, "PUT", `packages/${id}`, { model_id: bea, answer: "yes" });
  await jo.page(`models/${id}`);
  await jo.send(200, "PUT", `packages/${id}`, { model_id: ada, answer: "no" });
  await stranger.page(`models/${id}`, 404);
  await stranger.send(404, "GET", `packages/${id}/photos/${photo}`);
  assert.ok((await cam.page("models")).includes("All answered"));
  const seen = await expect(200, me.call, "GET", me.page(`castings/packages/${id}`));
  assert.ok(seen.includes("Cam Client") && seen.includes("Jo Client") && seen.includes("Love her") && !seen.includes(">Ended<"));
  // Giving the package to another client takes it out of view until someone shows it again.
  await me.send(200, "PUT", `castings/packages/${id}`, { ...fields, client_id: other });
  await stranger.page(`models/${id}`, 404);
  await cam.page(`models/${id}`, 404);
});

test("merging clients moves their accounts, and one person can be a model and a client", async () => {
  const me = await agency();
  const [ada, acme, old] = [await me.model("Ada"), await me.client("Acme"), await me.client("Acme Ltd")];
  const cam = await clientAccount(me, old);
  await me.send(200, "POST", `clients/${acme}/merge`, { from: old });
  await expect(200, cam.call, "GET", `/client/${acme}`);
  await cam.page("", 404);
  const mine = await account(me, ada);
  const { path } = await me.send(201, "POST", `clients/${acme}/accounts`, { email: mine.email });
  await expect(200, mine.call, "POST", `/api${path}`, {});
  assert.ok((await mine.page()).includes("Switch"));
  const both = await expect(200, mine.call, "GET", "/studio");
  assert.ok(both.includes("Your work as a model") && both.includes("Your work as a client"));
});
