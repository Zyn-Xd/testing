import assert from "node:assert/strict";
import { before, test } from "node:test";
import { agency, expect } from "./bookings-helper.mjs";

let us;
before(async () => { us = await agency(); });

/** The mark a person's form carries, read from the edit page as the browser would get it. */
async function openForm(path) {
  const page = await expect(200, us.call, "GET", us.page(path));
  const [, seen] = page.match(/seen\\?":\\?"([0-9a-f]{16})/) ?? [];
  assert.ok(seen, `${path} has a mark`);
  return seen;
}

test("saving a booking over someone else's change is refused", async () => {
  const id = await us.booking({ title: "Lookbook", starts_on: "2027-03-01", location: "Pier" }, [await us.model("Ada")]);
  const form = { title: "Lookbook", starts_on: "2027-03-01", location: "Pier" };
  const [mine, theirs] = [await openForm(`bookings/${id}/edit`), await openForm(`bookings/${id}/edit`)];
  await us.send(200, "PUT", `bookings/${id}`, { ...form, location: "Beach", seen: theirs });
  assert.match((await us.send(409, "PUT", `bookings/${id}`, { ...form, notes: "Mine", seen: mine })).error, /changed this booking after you opened it/);
  assert.equal((await us.read(id)).location, "Beach", "their change is still there");
  // Placing an option isn't an edit of the details, so an open form can still be saved.
  const again = await openForm(`bookings/${id}/edit`);
  await us.send(200, "POST", `bookings/${id}/status`, { from: "enquiry", to: "option", until: "2027-02-01" });
  await us.send(200, "PUT", `bookings/${id}`, { ...form, notes: "Mine", seen: again });
  assert.equal((await us.read(id)).notes, "Mine");
});

test("so is saving a client", async () => {
  const id = await us.client("Acme");
  const form = { name: "Acme", type: "brand", tags: "beauty, paid late" };
  await us.send(200, "PUT", `clients/${id}`, form);
  const [mine, theirs] = [await openForm(`clients/${id}/edit`), await openForm(`clients/${id}/edit`)];
  await us.send(200, "PUT", `clients/${id}`, { ...form, tags: "beauty", seen: theirs });
  await us.send(409, "PUT", `clients/${id}`, { ...form, notes: "Mine", seen: mine });
  const again = await openForm(`clients/${id}/edit`);
  await us.send(201, "POST", `clients/${id}/contacts`, { name: "Sam" });
  await us.send(200, "PUT", `clients/${id}`, { ...form, notes: "Mine", seen: again });
});

test("and a model", async () => {
  const id = await us.model("Bea");
  const form = { name: "Bea", city: "Leeds", tags: ["Commercial"], skills: [] };
  await us.send(200, "PUT", `models/${id}`, form);
  const [mine, theirs] = [await openForm(`models/${id}/edit`), await openForm(`models/${id}/edit`)];
  await us.send(200, "PUT", `models/${id}`, { ...form, city: "York", seen: theirs });
  await us.send(409, "PUT", `models/${id}`, { ...form, phone: "07000", seen: mine });
  const again = await openForm(`models/${id}/edit`);
  await us.send(201, "POST", `models/${id}/dates`, { kind: "travel", startsOn: "2027-08-01", note: "Paris" });
  await us.send(200, "PUT", `models/${id}`, { ...form, phone: "07000", seen: again });
});
