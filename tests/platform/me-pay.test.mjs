import assert from "node:assert/strict";
import { test } from "node:test";
import { agency, expect } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { account } from "./me-helper.mjs";
import { day, moneyWorkspace } from "./money-seed.mjs";

test("a model sees their own pay only when the agency shows it", async () => {
  const me = await moneyWorkspace();
  const { model } = me.ids;
  const show = (on) => expect(200, me.call, "PUT", me.api("models/access"), on ? { pay: "on" } : {});
  await me.issued("invoice", { notes: "Private note", lines: [me.line({ description: "Coat day", unit_price: 100_000, model_id: model, commission: 2000 }), me.line({ description: "Someone else", unit_price: 77_700 })] });
  await expect(201, me.call, "POST", me.api("money/payouts"), { model_id: model, amount: 30_000, paid_on: day(), note: "Bank transfer" });
  await expect(201, me.call, "POST", me.api("money/charges"), { model_id: model, kind: "cost", what: "Prints", amount: 5_000, charged_on: day() });
  const mine = await account(me, model);
  assert.ok(!(await mine.page()).includes(`${mine.base}/pay`), "no tab");
  const hidden = await mine.page("pay");
  assert.ok(hidden.includes("doesn’t show pay here") && !hidden.includes("800.00") && !hidden.includes("Coat day"));
  await mine.send(403, "GET", "pay");

  await show(true);
  const page = await mine.page("pay");
  for (const text of ["£800.00", "£300.00", "£50.00", "£450.00", "Coat day", "Bank transfer", "Prints", "Test client", "Not yet"]) assert.ok(page.includes(text), text);
  for (const text of ["Someone else", "777.00", "Private note", "INV"]) assert.ok(!page.includes(text), text);
  assert.ok((await mine.page()).includes(`${mine.base}/pay`));
  const told = async () => (await mine.page()).includes("A payment to you was recorded: £12.34");
  assert.ok(!(await mine.page()).includes("A payment to you"), "the one recorded while pay was hidden isn't news");
  const { id: extra } = await expect(201, me.call, "POST", me.api("money/payouts"), { model_id: model, amount: 1_234, paid_on: day() });
  assert.ok(await told());
  await expect(200, me.call, "DELETE", me.api(`money/payouts/${extra}`));
  assert.ok(!(await told()), "a payment entered by mistake");
  await expect(201, me.call, "POST", me.api("money/payouts"), { model_id: model, amount: 1_234, paid_on: day() });
  await show(false);
  assert.ok(!(await told()), "hidden with the rest of their pay");
  await show(true);
  sql("DELETE FROM money_payouts WHERE model_id = ? AND amount = 1234", model);
  const csv = await mine.send(200, "GET", "pay");
  assert.ok(csv.includes("Work,Coat day,Test client,1000,200,800,Not yet") && /Paid to you,Bank transfer,,,,'?-300/.test(csv), csv);
  await show(false);
  await mine.send(403, "GET", "pay");
});

test("only people who see money choose, and the list says who can sign in", async () => {
  const me = await agency();
  const [ada] = [await me.model("Ada"), await me.model("Bea")];
  await me.model("Cleo");
  const booker = await me.person("booker");
  await me.send(403, "PUT", "models/access", { pay: "on" }, booker);
  await account(me, ada);
  await me.send(201, "POST", `models/${(await me.model("Dee"))}/accounts`, { email: `dee-${me.handle}@example.com`, who: "model" });
  const list = async (state = "all", call = me.call) => expect(200, call, "GET", me.page(`models/accounts?state=${state}`));
  const all = await list();
  assert.ok(all.includes("Everyone (4)") && all.includes("No account (2)") && all.includes("Invited (1)") && all.includes("Can sign in (1)") && all.includes("your commission"));
  const none = await list("none", booker);
  assert.ok(none.includes("Bea") && none.includes("Cleo") && !none.includes(">Ada<") && !none.includes("your commission"));
  assert.equal((await (await me.person("viewer"))("GET", me.page("models/accounts"))).status, 404);
});
