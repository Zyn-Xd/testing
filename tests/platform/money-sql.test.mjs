// The rules kept by the database itself, tried on an empty one in memory.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { beforeEach, test } from "node:test";
import { creditTax, lineSums, split, totals } from "../../lib/platform/money/sums.ts";

const sql = (name) => readFileSync(new URL(`../../migrations/${name}.sql`, import.meta.url), "utf8");
let db;
let count;
const run = (text, ...values) => db.prepare(text).run(...values);
const one = (text, ...values) => db.prepare(text).get(...values);
const refused = (code, action) => assert.throws(action, (error) => error.message.includes(`money:${code}`) || assert.fail(`${error.message}, not ${code}`));

beforeEach(() => {
  db = new DatabaseSync(":memory:");
  count = 0;
  db.exec(sql("0003_platform") + sql("0050_money"));
  for (const org of ["a", "b"]) {
    run("INSERT INTO orgs (id, handle, name, kind, created_at) VALUES (?1, ?1, ?1, 'agency', 0)", org);
    run("INSERT INTO clients (id, org_id, name, created_at, updated_at) VALUES (?1 || '-client', ?1, 'Client', 0, 0)", org);
    run("INSERT INTO models (id, org_id, name, created_at, updated_at) VALUES (?1 || '-model', ?1, 'Model', 0, 0)", org);
  }
});

function draft(kind = "invoice", lines = [[100, 10_000, 2000]], more = {}, org = "a") {
  const id = `${kind}-${++count}`;
  const priced = lines.map(([quantity, unit_price, tax_rate, extra = {}]) => ({ quantity, unit_price, tax_rate, ...lineSums({ quantity, unit_price, tax_rate }), commission: 0, model_id: null, expense_id: null, credits_line_id: null, ...extra }));
  const sum = totals(priced);
  run("INSERT INTO money_documents (id, org_id, kind, currency, client_id, from_quote_id, from_job_id, credits_id, net, tax, total, created_at, updated_at) VALUES (?, ?, ?, 'GBP', ?, ?, ?, ?, ?, ?, ?, 0, 0)", id, org, kind, `${org}-client`, more.from_quote_id ?? null, more.from_job_id ?? null, more.credits_id ?? null, sum.net, sum.tax, sum.total);
  priced.forEach((l, i) => run("INSERT INTO money_lines (id, org_id, document_id, position, description, quantity, unit_price, tax_rate, net, tax, commission, model_id, expense_id, credits_line_id) VALUES (?, ?, ?, ?, 'Work', ?, ?, ?, ?, ?, ?, ?, ?, ?)", `${id}/${i}`, org, id, i, l.quantity, l.unit_price, l.tax_rate, l.net, l.tax, l.commission, l.model_id, l.expense_id, l.credits_line_id));
  return id;
}
const issue = (id) => {
  run("UPDATE money_documents SET state = 'issued', number = (SELECT coalesce(max(d.number), 0) + 1 FROM money_documents d WHERE d.org_id = money_documents.org_id AND d.kind = money_documents.kind), version = version + 1 WHERE id = ?", id);
  return id;
};
const set = (id, state) => run("UPDATE money_documents SET state = ?, version = version + 1 WHERE id = ?", state, id);
const pay = (invoice, amount, kind = "payment", org = "a") => run("INSERT INTO money_payments (id, org_id, invoice_id, kind, amount, paid_on, method, created_at) VALUES (?, ?, ?, ?, ?, '2027-01-01', 'Bank', 0)", `pay-${++count}`, org, invoice, kind, amount);
const invoice = (id) => one("SELECT paid, credited, balance FROM money_invoices WHERE id = ?", id);
const credit = (id, amount) => {
  const line = one("SELECT * FROM money_lines WHERE document_id = ?", id);
  const before = one("SELECT coalesce(sum(l.net), 0) AS net, coalesce(sum(l.tax), 0) AS tax FROM money_lines l JOIN money_documents d ON d.id = l.document_id WHERE l.credits_line_id = ? AND d.state = 'issued'", line.id);
  return issue(draft("credit", [[100, amount, line.tax_rate, { net: amount, tax: creditTax(line, before, amount), credits_line_id: line.id }]], { credits_id: id }));
};

test("numbers run on their own for each workspace and kind", () => {
  const made = [issue(draft()), issue(draft()), issue(draft("quote")), issue(draft("invoice", undefined, {}, "b")), issue(draft())];
  assert.deepEqual(made.map((id) => one("SELECT number FROM money_documents WHERE id = ?", id).number), [1, 2, 1, 1, 3]);
  const next = draft();
  refused("number", () => run("UPDATE money_documents SET state = 'issued', number = 9, version = version + 1 WHERE id = ?", next));
});

test("an issued document can't be changed or deleted", () => {
  const id = issue(draft());
  for (const change of ["total = 1, net = 1, tax = 0", "bill_name = 'x'", "due_on = '2030-01-01'", "notes = 'x'", "number = 5", "answered_by = 'x'"]) refused("locked", () => run(`UPDATE money_documents SET ${change}, version = version + 1 WHERE id = ?`, id));
  refused("locked", () => run("UPDATE money_documents SET client_id = 'b-client' WHERE id = ?", id));
  refused("state", () => run("UPDATE money_documents SET state = 'draft', number = NULL, version = version + 1 WHERE id = ?", id));
  refused("locked", () => run("DELETE FROM money_documents WHERE id = ?", id));
  refused("locked", () => run("DELETE FROM money_lines WHERE document_id = ?", id));
  refused("locked", () => run("UPDATE money_lines SET description = 'x' WHERE document_id = ?", id));
  refused("locked", () => run("INSERT INTO money_lines (id, org_id, document_id, position, description, quantity, unit_price, tax_rate, net, tax) VALUES ('x', 'a', ?, 9, 'x', 100, 1, 0, 1, 0)", id));
});

test("a change based on an old version is refused", () => {
  const id = draft();
  run("UPDATE money_documents SET notes = 'one', version = 2 WHERE id = ?", id);
  refused("stale", () => run("UPDATE money_documents SET notes = 'two', version = 2 WHERE id = ?", id));
});

test("the database keeps the rounding rule", () => {
  const id = draft();
  assert.throws(() => run("INSERT INTO money_lines (id, org_id, document_id, position, description, quantity, unit_price, tax_rate, net, tax) VALUES ('x', 'a', ?, 9, 'x', 150, 33333, 2000, 49999, 10000)", id), /CHECK/);
  run("UPDATE money_documents SET net = 1, tax = 0, total = 1, version = version + 1 WHERE id = ?", id);
  refused("sums", () => issue(id));
  refused("empty", () => issue(draft("invoice", [[100, 0, 0]])));
  for (let price = 1; price < 400; price += 7) draft("quote", [[33, price, 1750], [150, price, 333]]);
});

test("payments can't pass what is owed, nor refunds what was paid", () => {
  const id = draft();
  refused("unpayable", () => pay(id, 1));
  issue(id);
  refused("unpayable", () => pay(id, 1, "payment", "b"));
  pay(id, 5000);
  refused("over", () => pay(id, 7001));
  pay(id, 7000);
  assert.deepEqual({ ...invoice(id) }, { paid: 12_000, credited: 0, balance: 0 });
  refused("refund", () => pay(id, 12_001, "refund"));
  pay(id, 6000, "refund");
  refused("refund", () => run("DELETE FROM money_payments WHERE amount = 7000"));
  assert.equal(invoice(id).balance, 6000);
});

test("credits stop at what was charged, and a full credit leaves nothing", () => {
  const id = issue(draft("invoice", [[100, 9999, 1750]]));
  pay(id, 5000);
  credit(id, 3333);
  credit(id, 3333);
  refused("credit", () => credit(id, 3334));
  db.exec("DELETE FROM money_documents WHERE state = 'draft'");
  credit(id, 3333);
  assert.deepEqual({ ...invoice(id) }, { paid: 5000, credited: 11_749, balance: -5000 });
  refused("credit", () => issue(draft("credit", [[100, 1, 0, { net: 1, tax: 0, credits_line_id: "nothing" }]], { credits_id: id })));
});

test("voiding needs a clean invoice", () => {
  const paid = issue(draft());
  pay(paid, 100);
  refused("paid", () => set(paid, "void"));
  const credited = issue(draft());
  credit(credited, 100);
  refused("credited", () => set(credited, "void"));
  const clean = issue(draft());
  set(clean, "void");
  refused("unpayable", () => pay(clean, 1));
  refused("state", () => set(clean, "issued"));
});

test("a quote is answered once and invoiced once", () => {
  const quote = issue(draft("quote"));
  refused("quote", () => draft("invoice", undefined, { from_quote_id: quote }));
  set(quote, "accepted");
  refused("state", () => set(quote, "declined"));
  const first = issue(draft("invoice", undefined, { from_quote_id: quote }));
  assert.throws(() => draft("invoice", undefined, { from_quote_id: quote }), /UNIQUE/);
  refused("invoiced", () => set(quote, "void"));
  set(first, "void");
  draft("invoice", undefined, { from_quote_id: quote });
});

test("a booking is invoiced once", () => {
  const first = draft("invoice", undefined, { from_job_id: "job" });
  assert.throws(() => draft("invoice", undefined, { from_job_id: "job" }), /UNIQUE/);
  run("DELETE FROM money_documents WHERE id = ?", first);
  draft("invoice", undefined, { from_job_id: "job" });
});

test("a model's share follows credits, and payouts stop at what is owed", () => {
  const id = issue(draft("invoice", [[100, 33_333, 2000, { model_id: "a-model", commission: 1750 }]]));
  const owed = () => one("SELECT net, fee, share FROM money_earnings WHERE org_id = 'a' AND model_id = 'a-model'");
  const payout = (amount) => run("INSERT INTO money_payouts (id, org_id, model_id, model_name, amount, paid_on, created_at) VALUES (?, 'a', 'a-model', 'Model', ?, '2027-01-01', 0)", `out-${++count}`, amount);
  assert.deepEqual({ ...owed() }, { net: 33_333, ...split(33_333, 1750) });
  credit(id, 111);
  assert.deepEqual({ ...owed() }, { net: 33_222, ...split(33_222, 1750) });
  payout(20_000);
  refused("owed", () => payout(owed().share - 20_000 + 1));
  payout(owed().share - 20_000);
  refused("owed", () => payout(1));
});

test("an expense is billed once and then fixed", () => {
  run("INSERT INTO money_expenses (id, org_id, spent_on, category, description, amount, created_at, updated_at) VALUES ('e', 'a', '2027-01-01', 'Travel', 'Train', 500, 0, 0)");
  const id = issue(draft("invoice", [[100, 500, 0, { expense_id: "e" }]]));
  refused("expense", () => draft("invoice", [[100, 500, 0, { expense_id: "e" }]]));
  db.exec("DELETE FROM money_documents WHERE state = 'draft'");
  refused("billed", () => run("UPDATE money_expenses SET amount = 1 WHERE id = 'e'"));
  refused("billed", () => run("DELETE FROM money_expenses WHERE id = 'e'"));
  set(id, "void");
  draft("invoice", [[100, 500, 0, { expense_id: "e" }]]);
});

test("deleting a client or model keeps the invoice, deleting a workspace removes everything", () => {
  run("INSERT INTO money_expenses (id, org_id, spent_on, category, description, amount, created_at, updated_at) VALUES ('e', 'a', '2027-01-01', 'Travel', 'Train', 500, 0, 0)");
  const id = issue(draft("invoice", [[100, 5000, 2000, { model_id: "a-model" }], [100, 500, 0, { expense_id: "e" }]]));
  pay(id, 5000);
  pay(id, 1000, "refund");
  run("DELETE FROM clients WHERE id = 'a-client'");
  run("DELETE FROM models WHERE id = 'a-model'");
  assert.deepEqual({ ...one("SELECT client_id, total FROM money_documents WHERE id = ?", id) }, { client_id: null, total: 6500 });
  run("DELETE FROM orgs WHERE id = 'a'");
  for (const table of ["documents", "lines", "payments", "expenses"]) assert.equal(one(`SELECT count(*) AS n FROM money_${table}`).n, 0, table);
});
