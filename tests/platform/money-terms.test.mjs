import assert from "node:assert/strict";
import { test } from "node:test";
import { creditWarnings, isOver } from "../../lib/platform/money/credit-words.ts";
import { afterDiscount, lineSums } from "../../lib/platform/money/sums.ts";
import { expect } from "./bookings-helper.mjs";
import { visitor } from "./helper.mjs";
import { day, moneyWorkspace, sql } from "./money-seed.mjs";

test("money off is rounded once and never goes below nothing", () => {
  assert.deepEqual([afterDiscount(10_000, 1000), afterDiscount(5, 5000), afterDiscount(3_333, 3333), afterDiscount(999, 10_000), afterDiscount(0, 5000), afterDiscount(1_000_000_000, 1)], [9_000, 2, 2_222, 0, 0, 999_900_000]);
  for (let price = 0; price < 500; price += 7) for (const off of [1, 333, 1250, 5000, 9999, 10_000]) {
    const now = afterDiscount(price, off);
    assert.ok(Number.isInteger(now) && now >= 0 && now <= price && Math.abs(now - (price * (10_000 - off)) / 10_000) <= 0.5, `${price} at ${off}`);
  }
});

test("warnings say who owes what, and only when it matters", () => {
  const credit = { client_id: "c", name: "Acme", credit_limit: 10_000, on_stop: 0, reason: "", owed: 10_000 };
  assert.equal(isOver(credit), false, "exactly at the limit is fine");
  assert.deepEqual([creditWarnings(null, "GBP", 5), creditWarnings(credit, "GBP")], [[], []]);
  assert.match(creditWarnings(credit, "GBP", 1)[0], /With this they’d owe £100\.01/);
  assert.match(creditWarnings({ ...credit, owed: 10_001 }, "GBP")[0], /owes £100\.01, over their limit of £100\.00/);
  assert.deepEqual(creditWarnings({ ...credit, credit_limit: null, owed: 1e9, on_stop: 1, reason: "Ask Jo" }, "GBP", 5), ["Acme is on stop: Ask Jo"]);
  assert.equal(creditWarnings({ ...credit, credit_limit: 0, owed: 0 }, "GBP", 1).length, 1, "a limit of nothing is a limit");
});

test("money off a line works through tax, shares, copies, credits and the paper", async () => {
  const me = await moneyWorkspace();
  const { model } = me.ids;
  const line = me.line({ quantity: 150, unit_price: 33_333, discount: 1250, model_id: model, commission: 2000 });
  const quote = await me.issued("quote", { lines: [line, me.line({ unit_price: 10_000 })] });
  const [saved, plain] = me.lines(quote);
  const each = afterDiscount(33_333, 1250);
  assert.deepEqual([saved.unit_price, saved.full_price, saved.discount, saved.net, saved.tax], [each, 33_333, 1250, ...Object.values(lineSums({ quantity: 150, unit_price: each, tax_rate: 2000 }))]);
  assert.deepEqual([plain.unit_price, plain.full_price, plain.discount], [10_000, null, 0]);
  await me.send("POST", `documents/${quote}/answer`, { answer: "accepted", name: "Jo" });
  const { data: from } = await me.send("POST", "documents", { from_quote: quote });
  assert.deepEqual(me.lines(from.id).map((l) => [l.unit_price, l.full_price, l.discount, l.net]), me.lines(quote).map((l) => [l.unit_price, l.full_price, l.discount, l.net]), "taken off once, not twice");
  assert.ok((await expect(200, me.call, "GET", me.page(`money/documents/${from.id}`))).includes("333.33"), "the editor shows the full price");
  await me.send("POST", `documents/${from.id}/issue`, { version: 1 });
  const { data: copy } = await me.send("POST", `documents/${from.id}/copy`, {});
  assert.equal(me.lines(copy.id)[0].discount, 1250);
  const paper = await expect(200, me.call, "GET", me.page(`money/documents/${from.id}`));
  assert.ok(paper.includes("12.5% off £333.33") && paper.includes("£291.66"));
  const { data: link } = await me.send("POST", `documents/${from.id}/links`, { days: 7 });
  assert.ok((await visitor()("GET", link.path)).data.includes("12.5% off £333.33"));
  const [first] = me.lines(from.id);
  assert.equal(sql("SELECT sum(share) AS n FROM money_earnings WHERE model_id = ?", model)[0].n, first.net - Math.floor((first.net * 2000 + 5000) / 10_000));
  assert.equal((await me.send("POST", `documents/${from.id}/credit`, { reason: "All", lines: [{ line_id: first.id, amount: first.net }] })).status, 201);
  assert.equal(sql("SELECT sum(share) AS n FROM money_earnings WHERE model_id = ?", model)[0].n, 0);

  for (const discount of [-1, 10_001, 1.5, "10"]) assert.equal((await me.send("POST", "documents", { kind: "invoice", client_id: me.ids.client, lines: [me.line({ discount })] })).status, 400, String(discount));
  const free = await me.draft("invoice", { lines: [me.line({ discount: 10_000 })] });
  assert.equal((await me.send("POST", `documents/${free}/issue`, { version: 1 })).status, 409, "nothing to pay");
  // The database checks it too, whatever writes to it.
  assert.throws(() => sql("UPDATE money_lines SET discount = 500 WHERE document_id = ?", free), /money:discount/);
  assert.throws(() => sql("UPDATE money_lines SET discount = 0, full_price = NULL WHERE document_id = ?", from.id), /money:locked/);
});

test("invoices can start from a chosen number, until the first is issued", async () => {
  const [me, other] = [await moneyWorkspace(), await moneyWorkspace()];
  const set = (first, who = me) => who.send("PUT", "settings/number", { first });
  for (const bad of [0, 1.5, 1_000_001, "7", null]) assert.equal((await set(bad)).status, 400, String(bad));
  assert.equal((await set(500)).status, 200);
  assert.equal((await set(240)).status, 200);
  // Saving the other settings doesn't touch it.
  assert.equal((await me.send("PUT", "settings", { business_name: "", address: "", tax_number: "", payment_details: "", tax_rate: 2000, due_days: 30, terms: "", commission: 0 })).status, 200);
  assert.ok((await expect(200, me.call, "GET", me.page("money/settings"))).includes('value="240"'));
  const quote = await me.issued("quote");
  assert.equal(me.doc(quote).number, 1, "quotes still count from 1");
  const drafts = await Promise.all([1, 2, 3, 4].map(() => me.draft()));
  const issued = await Promise.all([...drafts.map((id) => me.send("POST", `documents/${id}/issue`, { version: 1 })), set(900)]);
  assert.deepEqual(issued.slice(0, 4).map((answer) => answer.data.number).sort(), issued[4].status === 200 ? [900, 901, 902, 903] : [240, 241, 242, 243], "no gaps, even when the start is changed at the same moment");
  const late = await set(1);
  assert.equal(late.status, 409);
  assert.match(late.data.error, /already been issued/);
  assert.ok((await expect(200, me.call, "GET", me.page("money/settings"))).includes("can’t be changed now"));
  const id = await me.issued("invoice");
  const credit = await me.send("POST", `documents/${id}/credit`, { reason: "x", lines: [{ line_id: me.lines(id)[0].id, amount: 5 }] });
  assert.equal(credit.data.number, 1, "so do credit notes");
  assert.equal(other.doc(await other.issued("invoice")).number, 1, "another workspace isn't touched");
});

test("a client over their limit or on stop is pointed out but never blocked", async () => {
  const [me, other] = [await moneyWorkspace(), await moneyWorkspace()];
  const { client, job } = me.ids;
  const set = (body, who = me, id = client) => who.send("PUT", `credit/${id}`, body);
  const see = (path, call = me.call) => expect(200, call, "GET", me.page(path));
  assert.ok((await see("money/credit")).includes("No client has a limit yet"));
  assert.equal((await set({ limit: "abc" })).status, 400);
  assert.equal((await set({ on_stop: "on", reason: "" })).status, 400);
  assert.equal((await set({ limit: "5" }, other)).status, 404);
  assert.equal((await set({ limit: "600.00" })).status, 200);
  const first = await me.issued("invoice", { lines: [me.line()] }); // 600.00 with tax
  assert.ok((await see("money/credit")).includes("within it") && !(await see("todo")).includes("over their credit limit"));
  const draft = await me.draft("invoice", { lines: [me.line({ unit_price: 1, tax_rate: 0 })] });
  assert.ok((await see(`money/documents/${draft}`)).includes("With this they’d owe £600.01"));
  assert.equal((await me.send("POST", `documents/${draft}/issue`, { version: 1 })).status, 201, "never blocked");
  assert.ok((await see("money/credit")).includes("£0.01 over") && (await see("todo")).includes("Clients over their credit limit") && (await see(`clients/${client}`)).includes("over the limit"));

  sql("UPDATE jobs SET status = 'option', starts_on = '2027-05-01' WHERE id = ?", job);
  assert.equal((await set({ limit: "600", on_stop: "on", reason: "Two bounced payments" })).status, 200);
  const email = `booker-${me.handle}@example.com`;
  const { path } = await expect(201, me.call, "POST", me.api("team/invites"), { email, role: "booker", days: 1 });
  const booker = visitor();
  await expect(201, booker, "POST", `/api${path}/join`, { name: "B", email, password: "a long test password" });
  assert.ok((await see(`bookings/${job}`)).includes("Two bounced payments"));
  const theirs = await see(`bookings/${job}`, booker);
  assert.ok(theirs.includes("is on stop. Ask someone") && !theirs.includes("bounced") && !theirs.includes("600"));
  assert.ok(!(await see(`clients/${client}`, booker)).includes("bounced"));
  assert.equal((await booker("PUT", me.api(`money/credit/${client}`), { limit: "" })).status, 403);
  await expect(200, me.call, "POST", me.api(`bookings/${job}/status`), { from: "option", to: "confirmed" });

  // Paying brings them back under. A merge brings the terms, and what was owed, along.
  await me.send("POST", `documents/${first}/payments`, { kind: "payment", amount: 60_000, paid_on: day(), method: "Cash", note: "" });
  assert.ok(!(await see("todo")).includes("Clients over their credit limit"));
  const { id: keep } = await expect(201, me.call, "POST", me.api("clients"), { name: "Kept client", type: "brand" });
  assert.equal((await set({ limit: "0" }, me, keep)).status, 200);
  await expect(200, me.call, "POST", me.api(`clients/${keep}/merge`), { from: client });
  const rows = sql("SELECT * FROM client_credit WHERE org_id = ?", me.ids.org);
  assert.deepEqual(rows.map((r) => [r.client_id, r.credit_limit, r.on_stop, r.reason]), [[keep, 0, 1, "Two bounced payments"]]);
  const list = await see("money/credit");
  assert.ok(list.includes("Kept client") && list.includes("£0.01 over"), "invoices of the merged client count");
  assert.equal((await set({ limit: "", on_stop: false }, me, keep)).status, 200);
  assert.equal(sql("SELECT count(*) AS n FROM client_credit WHERE org_id = ?", me.ids.org)[0].n, 0);
});
