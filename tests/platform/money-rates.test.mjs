import assert from "node:assert/strict";
import { test } from "node:test";
import { lineFromRate, rateText } from "../../lib/platform/money/rate-lines.ts";
import { moneyWorkspace } from "./money-seed.mjs";

const ok = async (status, request) => {
  const answer = await request;
  assert.equal(answer.status, status, JSON.stringify(answer.data).slice(0, 300));
  return answer.data;
};

test("a rate becomes a line, and a percentage is worked out once", () => {
  assert.deepEqual(lineFromRate({ name: "Shoot", unit: "half day", price: 40_000 }, 0, "GBP"), { description: "Shoot, half day", unit_price: 40_000 });
  assert.equal(lineFromRate({ name: "Studio Day", unit: "day", price: 1 }, 0, "GBP").description, "Studio Day");
  assert.equal(lineFromRate({ name: "Holiday rate", unit: "day", price: 1 }, 0, "GBP").description, "Holiday rate, day");
  assert.deepEqual(lineFromRate({ name: "Travel", unit: "job", price: 5_000 }, 99, "GBP"), { description: "Travel", unit_price: 5_000 });
  assert.deepEqual(lineFromRate({ name: "Buyout", unit: "percent", price: 1250 }, 100_004, "GBP"), { description: "Buyout, 12.5% of £1,000.04", unit_price: 12_501 });
  assert.deepEqual([rateText({ unit: "hour", price: 5000 }, "GBP"), rateText({ unit: "percent", price: 15_000 }, "GBP")], ["£50.00 an hour", "150%"]);
});

test("rates belong to one workspace and show in the editor", async () => {
  const [me, other] = [await moneyWorkspace(), await moneyWorkspace()];
  const rate = (part) => ({ name: "Studio day", unit: "day", price: 80_000, note: "", ...part });
  const { id } = await ok(201, me.send("POST", "rates", rate()));
  for (const bad of [{ name: "" }, { unit: "week" }, { price: 0 }, { price: 1.5 }, { unit: "percent", price: 100_001 }]) await ok(400, me.send("POST", "rates", rate(bad)));
  for (const path of ["money/rates", "money/quotes/new", "money/invoices/new"]) assert.match((await ok(200, me.call("GET", me.page(path)))).replaceAll("<!-- -->", ""), /Studio day[\s\S]*£800\.00 a day/, path);
  assert.ok(!(await ok(200, other.call("GET", other.page("money/rates")))).includes("Studio day"));
  await ok(404, other.send("PUT", `rates/${id}`, rate()));
  await ok(404, other.send("DELETE", `rates/${id}`));
  await ok(200, me.send("PUT", `rates/${id}`, rate({ price: 90_000 })));
  assert.ok((await ok(200, me.call("GET", me.page("money/rates")))).includes("£900.00"));
  await ok(200, me.send("DELETE", `rates/${id}`));
  await ok(404, me.send("DELETE", `rates/${id}`));
});
