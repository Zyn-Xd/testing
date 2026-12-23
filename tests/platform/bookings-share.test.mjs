import assert from "node:assert/strict";
import { test } from "node:test";
import { todayIn } from "../../lib/platform/bookings/days.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { visitor } from "./helper.mjs";

test("a call sheet link shows the day, not fees or private notes, and can be cancelled", async () => {
  const us = await agency();
  const ada = await us.model("Ada");
  const id = await us.booking({ title: "Beach day", starts_on: "2027-03-01", call_time: "06:45", location: "West Pier", notes: "SECRET-NOTE", sheet_notes: "Bring a coat" });
  await us.send(201, "POST", `bookings/${id}/models`, { model: ada, fee: 987654 });
  await us.send(200, "PUT", `bookings/${id}/contacts`, { items: [{ name: "Shown", phone: "07111 111", show_details: true }, { name: "Quiet", phone: "07222 222", email: "quiet@example.com" }] });
  await us.send(400, "POST", `bookings/${id}/share`, { until: "2020-01-01" });
  await us.send(400, "POST", `bookings/${id}/share`, { until: "2029-01-01" });
  const { path } = await us.send(201, "POST", `bookings/${id}/share`, { until: todayIn("Europe/London") });
  const guest = visitor();
  const page = await guest("GET", path);
  assert.equal(page.status, 200);
  for (const text of ["Beach day", "06:45", "West Pier", "Bring a coat", "Ada", "Shown", "07111 111", "Quiet"]) assert.ok(page.data.includes(text), text);
  for (const text of ["SECRET-NOTE", "987654", "9,876", "07222 222", "quiet@example.com", us.email]) assert.ok(!page.data.includes(text), text);
  assert.match(page.data, /<meta name="robots" content="[^"]*noindex/);
  const file = await guest("GET", `/api${path}`);
  assert.equal(file.status, 200);
  assert.match(file.data, /SUMMARY:Beach day/);
  assert.doesNotMatch(file.data, /SECRET-NOTE|987654/);
  assert.doesNotMatch(JSON.stringify(await us.read(id)), new RegExp(path.split("/").pop()), "the link itself isn't kept");

  await us.send(200, "DELETE", `bookings/${id}/share/${(await us.read(id)).shares[0].id}`);
  await expect(404, guest, "GET", path);
  await expect(404, guest, "GET", `/api${path}`);
  await expect(404, guest, "GET", "/s/bookings/wrong");
});

test("a link ends after its last day", async () => {
  const us = await agency();
  const timezone = (zone) => us.send(200, "PUT", "team/settings", { name: "T", currency: "GBP", timezone: zone });
  await timezone("Pacific/Pago_Pago");
  const id = await us.booking({ title: "Beach day", starts_on: "2027-03-01" });
  const { path } = await us.send(201, "POST", `bookings/${id}/share`, { until: todayIn("Pacific/Pago_Pago") });
  await expect(200, visitor(), "GET", path);
  await timezone("Pacific/Kiritimati");
  await expect(404, visitor(), "GET", path);
});
