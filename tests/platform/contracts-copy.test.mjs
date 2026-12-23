import assert from "node:assert/strict";
import { test } from "node:test";
import { agency, expect } from "./bookings-helper.mjs";

test("a new template can start from another one", async () => {
  const me = await agency();
  const { id } = await me.send(201, "POST", "contracts/templates", { name: "Day rate", body: "Works for {client_name} by the day" });
  const page = await expect(200, me.call, "GET", me.page(`contracts/templates/new?copy=${id}`));
  assert.match(page, /Day rate \(copy\)/);
  assert.match(page, /by the day/);
  assert.equal((await me.send(200, "GET", "contracts/templates")).templates.length, 1, "opening it saves nothing");
  const other = await agency();
  await expect(404, other.call, "GET", other.page(`contracts/templates/new?copy=${id}`));
  const secret = (await me.send(201, "POST", "contracts/templates", { name: "Fees inside", body: "Hello", fees: true })).id;
  await expect(404, await me.person("booker"), "GET", me.page(`contracts/templates/new?copy=${secret}`));
});
