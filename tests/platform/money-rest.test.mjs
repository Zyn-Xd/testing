import assert from "node:assert/strict";
import { test } from "node:test";
import { reminder } from "../../lib/platform/money/reminder.ts";
import { visitor } from "./helper.mjs";
import { day, moneyWorkspace, sql } from "./money-seed.mjs";

const status = async (expected, request) => {
  const answer = await request;
  assert.equal(answer.status, expected, JSON.stringify(answer.data).slice(0, 300));
  return answer.data;
};

test("a quote by private link is answered once", async () => {
  const me = await moneyWorkspace();
  const draft = await me.draft("quote");
  await status(409, me.send("POST", `documents/${draft}/links`, { days: 30 }));
  const id = await me.issued("quote", { lines: [me.line({ model_id: me.ids.model, commission: 1234 })] });
  const { path } = await status(201, me.send("POST", `documents/${id}/links`, { days: 30 }));
  assert.equal(sql("SELECT count(*) AS n FROM money_links WHERE hash = ?", path.split("/").at(-1))[0].n, 0, "only the hash is kept");
  const client = visitor();
  const page = await status(200, client("GET", path));
  assert.ok(page.includes("QUO-0001") && page.includes("noindex"));
  assert.ok(!page.includes(me.email) && !page.includes("12.34"), "no email or commission on the page");
  const answer = (choice, name) => visitor()("POST", `/api${path}`, { answer: choice, name });
  await status(400, answer("accepted", " "));
  await status(400, answer("maybe", "Sam"));
  const answers = await Promise.all([answer("accepted", "Sam"), answer("declined", "Alex"), answer("accepted", "Sam"), answer("declined", "Jo")]);
  assert.deepEqual(answers.map((a) => a.status).sort(), [200, 409, 409, 409]);
  assert.equal(sql("SELECT count(*) AS n FROM activity WHERE org_id = ? AND action LIKE '%by private link'", me.ids.org)[0].n, 1);
  await status(409, answer("declined", "Sam"));
});

test("links end, can be cancelled, and expired quotes can't be accepted", async () => {
  const me = await moneyWorkspace();
  const id = await me.issued("invoice");
  const make = async (doc = id) => (await status(201, me.send("POST", `documents/${doc}/links`, { days: 7 }))).path;
  const works = async (path) => (await visitor()("GET", path)).data.includes("£600.00");
  const path = await make();
  assert.equal(await works(path), true);
  await status(409, visitor()("POST", `/api${path}`, { answer: "accepted", name: "Sam" }));
  const [link] = sql("SELECT id FROM money_links WHERE document_id = ?", id);
  await status(200, me.send("DELETE", `links/${link.id}`));
  assert.equal(await works(path), false);
  const second = await make();
  sql("UPDATE money_links SET expires_at = 1 WHERE document_id = ?", id);
  assert.equal(await works(second), false);
  await status(404, visitor()("POST", `/api/s/money/${"0".repeat(64)}`, { answer: "accepted", name: "Sam" }));

  const quote = await me.issued("quote", { due_on: day(5) });
  const quotePath = await make(quote);
  sql("INSERT INTO money_documents (id, org_id, kind, currency, client_id, bill_name, due_on, created_at, updated_at) VALUES (?, ?, 'quote', 'GBP', ?, 'Old', '2020-01-01', 0, 0)", `${quote}-old`, me.ids.org, me.ids.client);
  sql("INSERT INTO money_lines (id, org_id, document_id, position, description, quantity, unit_price, tax_rate, net, tax) VALUES (?, ?, ?, 0, 'Work', 100, 100, 0, 100, 0)", `${quote}-line`, me.ids.org, `${quote}-old`);
  sql("UPDATE money_documents SET net = 100, total = 100, version = 2 WHERE id = ?", `${quote}-old`);
  sql("UPDATE money_documents SET state = 'issued', number = 2, seller = '{\"name\":\"x\",\"address\":\"\",\"tax_number\":\"\",\"payment_details\":\"\"}', version = 3 WHERE id = ?", `${quote}-old`);
  const old = await make(`${quote}-old`);
  await status(409, visitor()("POST", `/api${old}`, { answer: "accepted", name: "Sam" }));
  await status(200, visitor()("POST", `/api${quotePath}`, { answer: "declined", name: "Sam" }));
});

test("a model's statement, and paying them", async () => {
  const me = await moneyWorkspace();
  const id = await me.issued("invoice", { lines: [me.line({ unit_price: 33_333, model_id: me.ids.model, commission: 2000 }), me.line()] });
  const page = await status(200, me.call("GET", me.page(`money/models/${me.ids.model}`)));
  assert.ok(page.includes("£266.66") && page.includes("£66.67")); // 333.33 less 66.67
  const pay = (amount) => me.send("POST", "payouts", { model_id: me.ids.model, amount, paid_on: day(-1) });
  await status(409, pay(26_667));
  assert.deepEqual((await Promise.all([pay(20_000), pay(20_000)])).map((a) => a.status).sort(), [201, 409]);
  const { id: rest } = await status(201, pay(6666));
  await status(200, me.send("DELETE", `payouts/${rest}`));
  await status(200, me.call("GET", me.page("money/models")));
  await status(201, me.send("POST", `documents/${id}/void`, { reason: "x" }));
  await status(409, pay(1));
});

test("expenses and charging them on", async () => {
  const me = await moneyWorkspace();
  const expense = { spent_on: day(-2), category: "Travel", supplier: "Trains", description: "Train", amount: 4550, rebill: true, client_id: me.ids.client };
  await status(400, me.send("POST", "expenses", { ...expense, client_id: "" }));
  await status(400, me.send("POST", "expenses", { ...expense, category: "Yachts" }));
  const { id } = await status(201, me.send("POST", "expenses", expense));
  await status(200, me.send("PUT", `expenses/${id}`, { ...expense, amount: 4600 }));
  assert.ok((await me.call("GET", me.page(`money/invoices/new?expense=${id}`))).data.includes("46.00"));
  await status(404, me.send("POST", "documents", { kind: "quote", client_id: me.ids.client, lines: [me.line({ expense_id: id })], job_id: "nothing" }));
  const invoice = await me.draft("invoice", { lines: [me.line({ expense_id: id, unit_price: 4600 })] });
  await status(409, me.send("POST", "documents", { kind: "invoice", client_id: me.ids.client, lines: [me.line({ expense_id: id })] }));
  await status(200, me.send("PUT", `documents/${invoice}`, { client_id: me.ids.client, lines: [me.line({ expense_id: id, unit_price: 4600 })], version: 1 }));
  await status(409, me.send("PUT", `expenses/${id}`, expense));
  await status(409, me.send("DELETE", `expenses/${id}`));
  await status(200, me.call("GET", me.page("money/expenses")));
  await status(200, me.send("DELETE", `documents/${invoice}`));
  await status(200, me.send("DELETE", `expenses/${id}`));
});

test("spreadsheets don't run what people typed", async () => {
  const me = await moneyWorkspace();
  const id = await me.issued("invoice", { bill_name: '=HYPERLINK("http://evil.example")', reference: "@cmd" });
  await status(201, me.send("POST", `documents/${id}/payments`, { kind: "payment", amount: 60_000, paid_on: day(-1), method: "Cash", note: "+1" }));
  await status(201, me.send("POST", `documents/${id}/payments`, { kind: "refund", amount: 150, paid_on: day(-1), method: "Cash" }));
  const invoices = await status(200, me.send("GET", "export/invoices"));
  assert.ok(invoices.includes(`"'=HYPERLINK(""http://evil.example"")",'@cmd,GBP,500,100,600,0,598.5,1.5`), invoices);
  const payments = await status(200, me.send("GET", "export/payments"));
  assert.ok(payments.includes(",'+1") && payments.includes(",-1.5,"), payments);
  assert.equal((await status(200, me.send("GET", "export/invoices?year=1999"))).trim().split("\n").length, 1);
  await status(400, me.send("GET", "export/invoices?year=x"));
  await status(404, me.send("GET", "export/constructor"));
  for (const sheet of ["credits", "expenses", "payouts"]) await status(200, me.send("GET", `export/${sheet}`));
});

test("the overview and lists", async () => {
  const me = await moneyWorkspace();
  const id = await me.issued("invoice");
  await status(201, me.send("POST", `documents/${id}/payments`, { kind: "payment", amount: 10_000, paid_on: day(-1), method: "Cash" }));
  const overview = await status(200, me.call("GET", me.page("money")));
  assert.ok(overview.includes("£500.00") && overview.includes("£100.00"));
  for (const [show, there] of [["all", true], ["unpaid", true], ["paid", false], ["overdue", false], ["draft", false]]) assert.equal((await me.call("GET", me.page(`money/invoices?show=${show}`))).data.includes("INV-0001</a>"), there, show);
  assert.ok((await me.call("GET", me.page("money/invoices?find=inv-0001"))).data.includes("INV-0001</a>"));
  for (const page of ["quotes", "quotes/new", "settings"]) await status(200, me.call("GET", me.page(`money/${page}`)));
});

test("another workspace, and people without the money permission, get nothing", async () => {
  const [me, other] = await Promise.all([moneyWorkspace(), moneyWorkspace()]);
  const id = await me.issued("invoice", { lines: [me.line({ model_id: me.ids.model, commission: 0 })] });
  const draft = await me.draft("quote");
  const { id: payment } = await status(201, me.send("POST", `documents/${id}/payments`, { kind: "payment", amount: 100, paid_on: day(-1), method: "Cash" }));
  const { id: payout } = await status(201, me.send("POST", "payouts", { model_id: me.ids.model, amount: 100, paid_on: day(-1) }));
  const expense = { spent_on: day(-1), category: "Office", description: "Paper", amount: 100 };
  const { id: spent } = await status(201, me.send("POST", "expenses", expense));
  await status(201, me.send("POST", `documents/${id}/links`, { days: 7 }));
  const [link] = sql("SELECT id FROM money_links WHERE document_id = ?", id);
  const pay = { kind: "payment", amount: 1, paid_on: day(-1), method: "Cash" };
  const tries = [
    ["PUT", `documents/${draft}`, { client_id: other.ids.client, lines: [], version: 1 }], ["DELETE", `documents/${draft}`], ["POST", `documents/${draft}/issue`, { version: 1 }], ["POST", `documents/${id}/void`, { reason: "x" }],
    ["POST", `documents/${id}/answer`, { answer: "accepted", name: "x" }], ["POST", `documents/${id}/credit`, { reason: "x", lines: [] }], ["POST", `documents/${id}/payments`, pay], ["POST", `documents/${id}/links`, { days: 7 }],
    ["DELETE", `payments/${payment}`], ["DELETE", `payouts/${payout}`], ["DELETE", `links/${link.id}`], ["PUT", `expenses/${spent}`, expense], ["DELETE", `expenses/${spent}`],
    ["POST", "payouts", { model_id: me.ids.model, amount: 1, paid_on: day(-1) }], ["POST", "expenses", { ...expense, job_id: me.ids.job }], ["POST", "documents", { from_job: me.ids.job }], ["POST", "documents", { from_quote: draft }],
  ];
  for (const [method, path, body] of tries) await status(404, other.send(method, path, body));
  for (const path of [`money/documents/${id}`, `money/documents/${draft}`, `money/models/${me.ids.model}`]) await status(404, other.call("GET", other.page(path)));
  assert.equal(sql("SELECT count(*) AS n FROM money_payments WHERE invoice_id = ?", id)[0].n, 1);

  sql("UPDATE members SET role = 'booker' WHERE org_id = ?", me.ids.org);
  for (const [method, path, body] of [...tries, ["PUT", "settings", {}], ["GET", "export/invoices"]]) await status(403, me.send(method, path, body));
  for (const path of ["money", "money/invoices", "money/quotes", "money/expenses", "money/models", "money/settings", "money/invoices/new", "money/quotes/new", `money/documents/${id}`, `money/models/${me.ids.model}`]) await status(404, me.call("GET", me.page(path)));
});

test("who owes what, by how late it is", async () => {
  const [me, other] = await Promise.all([moneyWorkspace(), moneyWorkspace()]);
  assert.match(await status(200, me.call("GET", me.page("money/owed"))), /Nobody owes you anything/);
  sql("INSERT INTO clients (id, org_id, name, created_at, updated_at) VALUES (?, ?, 'Late payer', 0, 0)", `${me.ids.client}-2`, me.ids.org);
  await me.issued("invoice");
  // A database rule stops an issued invoice from changing, so the late ones are issued with an old day to pay.
  const late = async (days, client, price) => {
    const id = await me.draft("invoice", { client_id: client, lines: [me.line({ unit_price: price, tax_rate: 0 })] });
    sql("UPDATE money_documents SET state = 'issued', number = (SELECT max(number) + 1 FROM money_documents WHERE org_id = ?1), issued_on = '2020-01-01', due_on = ?2, seller = '{}', version = version + 1 WHERE id = ?3", me.ids.org, day(-days), id);
  };
  await late(10, me.ids.client, 1100);
  await late(45, `${me.ids.client}-2`, 2200);
  await late(400, `${me.ids.client}-2`, 3300);
  const rows = (await status(200, me.call("GET", me.page("money/owed")))).split("<tbody>")[1].split("</tr>").map((row) => row.replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, "|").split("|").filter(Boolean));
  assert.deepEqual(rows.slice(0, 3), [["Late payer", "–", "–", "£22.00", "–", "£33.00", "£55.00"], ["Test client", "£600.00", "£11.00", "–", "–", "–", "£611.00"], ["Everyone", "£600.00", "£11.00", "£22.00", "–", "£33.00", "£666.00"]]);
  await status(404, other.call("GET", me.page("money/owed")));
});

test("expenses by year and category", async () => {
  const me = await moneyWorkspace();
  for (const [spent_on, category, description, amount] of [["2024-05-01", "Travel", "Old train", 1000], ["2025-05-01", "Travel", "New train", 2000], ["2025-06-01", "Travel", "Taxi", 500], ["2025-07-01", "Office", "Paper", 300]]) await status(201, me.send("POST", "expenses", { spent_on, category, description, amount }));
  const shown = async (query) => {
    const html = await status(200, me.call("GET", me.page(`money/expenses${query}`)));
    return [["Old train", "New train", "Taxi", "Paper"].filter((text) => html.includes(text)).join(), html.match(/£[\d.]+(?=<\/span><\/li><\/ul>)/)?.[0]];
  };
  assert.deepEqual(await shown(""), ["Old train,New train,Taxi,Paper", "£38.00"]);
  assert.deepEqual(await shown("?year=2025"), ["New train,Taxi,Paper", "£28.00"]);
  assert.deepEqual(await shown("?year=2025&category=Travel"), ["New train,Taxi", "£28.00"], "the sums are for the whole year");
  assert.deepEqual(await shown("?year=x&category=Yachts"), ["Old train,New train,Taxi,Paper", "£38.00"]);
});

test("a late invoice offers a reminder with what is still owed", async () => {
  const late = { client: "Acme", number: "INV-0001", owed: "£10.00", due: "Monday", agency: "Test", me: "Jo", payment: "" };
  const [soft, firm] = [reminder({ ...late, days: 1 }), reminder({ ...late, days: 31 })];
  assert.ok(soft.body.includes("1 day late") && soft.body.includes("just have been missed") && !soft.body.includes("How to pay"));
  assert.ok(firm.subject.includes("31 days late") && firm.body.includes("this week"));
  for (const { body } of [soft, firm]) assert.doesNotMatch(body, /court|legal|interest|undefined|null/i);

  const me = await moneyWorkspace();
  sql("UPDATE clients SET email = 'pay@example.com' WHERE id = ?", me.ids.client);
  assert.ok(!(await status(200, me.call("GET", me.page(`money/documents/${await me.issued("invoice")}`)))).includes("Remind them"), "not due yet");
  const id = await me.draft("invoice", { lines: [me.line({ unit_price: 12_300, tax_rate: 0 })] });
  sql("UPDATE money_documents SET state = 'issued', number = 2, issued_on = '2020-01-01', due_on = ?, seller = '{\"name\":\"x\",\"address\":\"\",\"tax_number\":\"\",\"payment_details\":\"\"}', version = version + 1 WHERE id = ?", day(-12), id);
  await status(201, me.send("POST", `documents/${id}/payments`, { kind: "payment", amount: 2300, paid_on: day(-1), method: "Cash" }));
  const page = await status(200, me.call("GET", me.page(`money/documents/${id}`)));
  assert.ok(page.includes("Remind them") && page.includes("£100.00 is still to pay") && page.includes("mailto:pay@example.com"));
});
