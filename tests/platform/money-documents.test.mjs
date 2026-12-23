import assert from "node:assert/strict";
import { test } from "node:test";
import { day, moneyWorkspace, sql } from "./money-seed.mjs";

const status = async (expected, request) => {
  const answer = await request;
  assert.equal(answer.status, expected, JSON.stringify(answer.data).slice(0, 300));
  return answer.data;
};

test("a draft can be changed, then issued, then not changed", async () => {
  const me = await moneyWorkspace();
  const id = await me.draft();
  const body = { client_id: me.ids.client, job_id: me.ids.job, notes: "Thank you", lines: [me.line({ quantity: 150, unit_price: 33_333 }), me.line({ unit_price: 5, tax_rate: 1750 })], version: 1 };
  assert.equal((await status(200, me.send("PUT", `documents/${id}`, body))).version, 2);
  await status(409, me.send("PUT", `documents/${id}`, body)); // The same version again: someone else saved first.
  const { net, tax, total, bill_name } = me.doc(id);
  assert.deepEqual([net, tax, total, bill_name], [50_005, 10_001, 60_006, "Test client"]);
  await status(200, me.call("GET", me.page(`money/documents/${id}`)));

  await status(409, me.send("POST", `documents/${id}/issue`, { version: 1 }));
  assert.equal((await status(201, me.send("POST", `documents/${id}/issue`, { version: 2 }))).number, 1);
  assert.deepEqual([me.doc(id).issued_on, me.doc(id).due_on !== null], [new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date()), true]);
  await status(409, me.send("PUT", `documents/${id}`, { ...body, version: 3 }));
  await status(409, me.send("DELETE", `documents/${id}`));
  await status(409, me.send("POST", `documents/${id}/issue`, { version: 3 }));
  const page = await status(200, me.call("GET", me.page(`money/documents/${id}`)));
  assert.ok(page.includes("INV-0001") && page.includes("£600.06"));
});

test("eight issued at once get eight numbers in a row", async () => {
  const me = await moneyWorkspace();
  const ids = await Promise.all(Array.from({ length: 8 }, () => me.draft()));
  const answers = await Promise.all(ids.map((id) => me.send("POST", `documents/${id}/issue`, { version: 1 })));
  assert.deepEqual(answers.map((a) => a.data.number).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8]);
});

test("one draft issued five times at once is issued once", async () => {
  const me = await moneyWorkspace();
  const id = await me.draft();
  const answers = await Promise.all(Array.from({ length: 5 }, () => me.send("POST", `documents/${id}/issue`, { version: 1 })));
  assert.deepEqual(answers.map((a) => a.status).sort(), [201, 409, 409, 409, 409]);
  await me.issued();
  assert.equal(sql("SELECT max(number) AS n FROM money_documents WHERE org_id = ?", me.ids.org)[0].n, 2);
});

test("bad drafts are refused", async () => {
  const [me, other] = await Promise.all([moneyWorkspace(), moneyWorkspace()]);
  const post = (part) => me.send("POST", "documents", { kind: "invoice", client_id: me.ids.client, lines: [me.line()], ...part });
  await status(404, post({ client_id: other.ids.client }));
  await status(404, post({ client_id: null }));
  await status(404, post({ job_id: other.ids.job }));
  await status(404, post({ lines: [me.line({ model_id: other.ids.model, commission: 0 })] }));
  await status(404, post({ lines: [me.line({ expense_id: "nothing" })] }));
  await status(400, post({ kind: "credit" }));
  await status(400, post({ lines: [me.line({ unit_price: -5 })] }));
  await status(400, post({ lines: [me.line({ unit_price: 1.5 })] }));
  await status(400, post({ lines: [me.line({ quantity: 0 })] }));
  await status(400, post({ lines: [me.line({ tax_rate: 10_001 })] }));
  await status(400, post({ lines: Array(101).fill(me.line()) }));
  await status(400, post({ due_on: "2027-02-30" }));
  const late = await me.draft("invoice", { due_on: "2020-01-01" });
  await status(400, me.send("POST", `documents/${late}/issue`, { version: 1 }));
  const empty = await me.draft("invoice", { lines: [] });
  await status(409, me.send("POST", `documents/${empty}/issue`, { version: 1 }));
  await status(200, me.send("DELETE", `documents/${empty}`));
});

test("a booking's fees become one invoice", async () => {
  const me = await moneyWorkspace();
  await status(200, me.send("PUT", "settings", { business_name: "Test Agency", address: "1 Road", tax_number: "T1", payment_details: "Sort 00", tax_rate: 2000, due_days: 14, terms: "Thanks", commission: 1750 }));
  assert.ok((await me.call("GET", me.page("money/invoices/new"))).data.includes("Test booking"));
  const answers = await Promise.all([1, 2, 3].map(() => me.send("POST", "documents", { from_job: me.ids.job })));
  assert.deepEqual(answers.map((a) => a.status).sort(), [201, 409, 409]);
  const { id } = answers.find((a) => a.status === 201).data;
  const [line] = me.lines(id);
  assert.deepEqual([line.net, line.tax, line.model_id, line.commission, me.doc(id).terms], [100_001, 20_000, me.ids.model, 1750, "Thanks"]);
  await status(201, me.send("POST", `documents/${id}/issue`, { version: 1 }));
  assert.equal(JSON.parse(me.doc(id).seller).name, "Test Agency");
  await status(201, me.send("POST", `documents/${id}/void`, { reason: "Wrong client" }));
  await status(201, me.send("POST", "documents", { from_job: me.ids.job }));
});

test("only an accepted quote becomes an invoice, once", async () => {
  const me = await moneyWorkspace();
  const quote = await me.issued("quote", { lines: [me.line({ unit_price: 999 })] });
  await status(409, me.send("POST", "documents", { from_quote: quote }));
  await status(201, me.send("POST", `documents/${quote}/answer`, { answer: "accepted", name: "Sam" }));
  await status(409, me.send("POST", `documents/${quote}/answer`, { answer: "declined", name: "Sam" }));
  const answers = await Promise.all([1, 2, 3].map(() => me.send("POST", "documents", { from_quote: quote })));
  assert.deepEqual(answers.map((a) => a.status).sort(), [201, 409, 409]);
  assert.equal(me.doc(answers.find((a) => a.status === 201).data.id).total, me.doc(quote).total);
  await status(409, me.send("POST", `documents/${quote}/void`, { reason: "No" }));
});

test("payments, refunds and credits", async () => {
  const me = await moneyWorkspace();
  const id = await me.issued("invoice", { lines: [me.line({ unit_price: 9999, tax_rate: 1750 })] }); // 117.49 with tax
  const pay = (amount, kind = "payment", paid_on = day(-1)) => me.send("POST", `documents/${id}/payments`, { kind, amount, paid_on, method: "Cash" });
  const { id: first } = await status(201, pay(5000));
  await status(400, pay(1, "payment", day(3)));
  await status(409, pay(6750));
  await status(409, pay(5001, "refund"));
  // Both would fit alone, but not together.
  assert.deepEqual((await Promise.all([pay(5000), pay(5000)])).map((a) => a.status).sort(), [201, 409]);
  await status(409, me.send("POST", `documents/${id}/void`, { reason: "x" }));

  const [line] = me.lines(id);
  const credit = (amount) => me.send("POST", `documents/${id}/credit`, { reason: "Shorter day", lines: [{ line_id: line.id, amount }] });
  assert.deepEqual((await Promise.all([credit(6000), credit(6000)])).map((a) => a.status).sort(), [201, 409]);
  await status(409, credit(4000));
  const last = await status(201, credit(3999));
  assert.deepEqual([me.invoice(id).credited, me.invoice(id).paid, me.invoice(id).balance], [11_749, 10_000, -10_000]);
  await status(200, me.call("GET", me.page(`money/documents/${last.id}`)));
  await status(409, me.send("PUT", `documents/${last.id}`, { client_id: me.ids.client, lines: [], version: 2 }));
  await status(201, pay(10_000, "refund"));
  await status(409, me.send("DELETE", `payments/${first}`));
  assert.equal(me.invoice(id).balance, 0);
});
