import assert from "node:assert/strict";
import { test } from "node:test";
import { monthsLater, quarters, yearOf, yearText, yearWith } from "../../lib/platform/money/periods.ts";
import { lineSums } from "../../lib/platform/money/sums.ts";
import { expect } from "./bookings-helper.mjs";
import { account } from "./me-helper.mjs";
import { day, moneyWorkspace, sql } from "./money-seed.mjs";

test("quarters and years cover every day once", () => {
  assert.deepEqual(quarters({ from: "2026-01-01", to: "2026-12-31" }).map((q) => `${q.from} ${q.to}`), ["2026-01-01 2026-03-31", "2026-04-01 2026-06-30", "2026-07-01 2026-09-30", "2026-10-01 2026-12-31"]);
  assert.deepEqual(quarters(yearOf("april", 2027)).map((q) => `${q.from} ${q.to}`), ["2027-04-06 2027-07-05", "2027-07-06 2027-10-05", "2027-10-06 2028-01-05", "2028-01-06 2028-04-05"]);
  assert.deepEqual(quarters({ from: "2026-02-10", to: "2026-02-10" }), [{ from: "2026-02-10", to: "2026-02-10" }]);
  // Begins on the 30th: no day is missed or counted twice around February.
  const parts = quarters({ from: "2027-11-30", to: "2028-11-29" });
  for (let i = 1; i < parts.length; i++) assert.equal(Date.parse(parts[i].from) - Date.parse(parts[i - 1].to), 86_400_000);
  assert.deepEqual([parts.length, parts[0].to, parts.at(-1).to], [4, "2028-02-28", "2028-11-29"]);
  assert.deepEqual([monthsLater("2028-01-31", 1), monthsLater("2026-12-15", 1)], ["2028-02-29", "2027-01-15"]);
  assert.deepEqual([yearWith("april", "2027-04-05"), yearWith("april", "2027-04-06"), yearWith("calendar", "2027-04-05"), yearText("april", 2099), yearText("calendar", 2026)], [2026, 2027, 2027, "2099/00", "2026"]);
});

/** Moves an issued paper to another day. Nobody can do that in the studio: the rule is put back straight away. */
function dated(id, on) {
  const [{ sql: rule }] = sql("SELECT sql FROM sqlite_master WHERE name = 'money_document_change'");
  sql("DROP TRIGGER money_document_change");
  try { sql("UPDATE money_documents SET issued_on = ? WHERE id = ?", on, id); } finally { sql(rule); }
}

test("tax by rate and quarter adds up to the papers, to the penny", async () => {
  const [me, other] = [await moneyWorkspace(), await moneyWorkspace()];
  const papers = [];
  for (let n = 0; n < 8; n++) {
    const lines = Array.from({ length: 5 }, (_, i) => me.line({ quantity: 33 + n * 17 + i, unit_price: 1_999 + n * 333 + i * 7, tax_rate: [2000, 500, 0, 1750, 2000][i] }));
    const id = await me.issued("invoice", { lines });
    dated(id, `2025-${String(1 + Math.floor(n / 2) * 3).padStart(2, "0")}-${n % 2 ? "01" : "15"}`);
    papers.push(id);
  }
  const [first] = me.lines(papers[0]);
  const credit = await me.send("POST", `documents/${papers[0]}/credit`, { reason: "Too much", lines: [{ line_id: first.id, amount: 101 }] });
  dated(credit.data.id, "2025-12-31");
  const gone = await me.issued("invoice", { lines: [me.line({ unit_price: 777_777 })] });
  dated(gone, "2025-05-05");
  await me.send("POST", `documents/${gone}/void`, { reason: "Wrong" });
  await me.draft("invoice", { lines: [me.line({ unit_price: 888_888 })] });
  await me.issued("quote", { lines: [me.line({ unit_price: 999_999 })] });

  const csv = await expect(200, me.call, "GET", me.api("money/tax?from=2025-01-01&to=2025-12-31"));
  const rows = csv.trim().split("\r\n").slice(1).map((line) => line.split(","));
  const pence = (text) => Math.round(Number(text.replace("'", "")) * 100);
  const sum = (list, column) => list.reduce((total, row) => total + pence(row[column]), 0);
  const total = (ids, what) => ids.reduce((all, id) => all + me.doc(id)[what], 0);
  assert.deepEqual([sum(rows, 4), sum(rows, 5)], [total(papers, "net"), total(papers, "tax")]);
  assert.deepEqual([sum(rows, 6), sum(rows, 7)], [101, me.doc(credit.data.id).tax]);
  assert.equal(sum(rows, 9), total(papers, "tax") - me.doc(credit.data.id).tax);
  for (let q = 0; q < 4; q++) {
    const mine = rows.filter((row) => row[0] === `2025-${String(1 + q * 3).padStart(2, "0")}-01`);
    assert.equal(sum(mine, 5), total(papers.slice(q * 2, q * 2 + 2), "tax"), `quarter ${q}`);
    for (const rate of ["20", "5", "0", "17.5"]) {
      const row = mine.find((one) => one[3] === rate);
      assert.equal(pence(row[5]), papers.slice(q * 2, q * 2 + 2).flatMap(me.lines).filter((line) => line.tax_rate === Number(rate) * 100).reduce((all, line) => all + lineSums(line).tax, 0), rate);
    }
  }
  const page = await expect(200, me.call, "GET", me.page("money/tax?from=2025-01-01&to=2025-12-31"));
  assert.ok(page.includes("17.5%") && page.includes("Tax you paid on expenses isn’t here") && page.includes("Check it with an accountant") && !page.includes("7,777.77") && !page.includes("8,888.88"));
  // Odd or very long dates fall back to this year, where nothing was issued except by mistake.
  for (const odd of ["from=x&to=y", "from=2025-12-31&to=2025-01-01", "from=2001-01-01&to=2025-12-31"]) assert.ok((await expect(200, me.call, "GET", me.api(`money/tax?${odd}`))).trim().split("\r\n").length < 3, odd);
  assert.ok((await expect(200, other.call, "GET", other.page("money/tax?from=2025-01-01&to=2025-12-31"))).includes("No invoices or credit notes"));
});

test("a model's year adds up, and the years follow on from each other", async () => {
  const me = await moneyWorkspace();
  const { model } = me.ids;
  const work = async (on, unit_price) => { const id = await me.issued("invoice", { lines: [me.line({ unit_price, model_id: model, commission: 2000, description: `Work on ${on}` }), me.line({ description: "Somebody else", unit_price: 66_600 })] }); dated(id, on); return id; };
  await work("2024-04-05", 100_000);
  await work("2024-04-06", 50_001);
  const late = await work("2025-01-10", 10_000);
  const [line] = me.lines(late);
  await me.send("POST", `documents/${late}/credit`, { reason: "Less", lines: [{ line_id: line.id, amount: 5_000 }] });
  for (const [amount, paid_on] of [[80_000, "2024-04-20"], [1_000, "2025-04-06"]]) assert.equal((await me.send("POST", "payouts", { model_id: model, amount, paid_on, note: "" })).status, 201);
  assert.equal((await me.send("POST", "charges", { model_id: model, kind: "cost", what: "Prints", amount: 2_500, charged_on: "2024-12-31" })).status, 201);
  const see = (query) => expect(200, me.call, "GET", me.page(`money/models/${model}/year?${query}`));

  const april = await see("kind=april&year=2024");
  // 50,001 at 20% is 10,000 commission. The credited half of the last job is off.
  for (const text of ["6 Apr 2024 to 5 Apr 2025", "£800.00", "£550.01", "−£110.00", "−£25.00", "−£800.00", "£415.01", "Work on 2024-04-06", "Prints"]) assert.ok(april.includes(text), text);
  assert.ok(!april.includes("Work on 2024-04-05") && !april.includes("Somebody else"));
  assert.ok((await see("kind=april&year=2025")).includes("£405.01"), "begins with 415.01, less 10.00 paid");
  const whole = await see("kind=calendar&year=2024");
  assert.ok(whole.includes("£1,500.01") && whole.includes("£375.01"), "1,200.01 earned, 25.00 off, 800.00 paid");
  assert.ok((await see("kind=odd&year=9999")).includes("Nothing was invoiced or paid in this year"));

  const mine = await account(me, model);
  assert.equal((await mine.call("GET", `${mine.base}/pay/year`)).status, 404, "pay isn't shown");
  await expect(200, me.call, "PUT", me.api("models/access"), { pay: "on" });
  const own = await mine.page("pay/year?kind=april&year=2024");
  assert.ok(own.includes("£415.01") && own.includes("Paid to you") && !own.includes("INV-") && !own.includes("Somebody else"));
  assert.ok((await mine.page("pay")).includes("pay/year"));
  const other = await moneyWorkspace();
  assert.equal((await other.call("GET", other.page(`money/models/${model}/year`))).status, 404);
});

test("what a booking made is what's invoiced, less shares and expenses", async () => {
  const [me, other] = [await moneyWorkspace(), await moneyWorkspace()];
  const { model, job, client } = me.ids;
  sql("UPDATE jobs SET starts_on = '2026-03-04' WHERE id = ?", job);
  const see = () => expect(200, me.call, "GET", me.page(`money/bookings/${job}`));
  assert.ok((await see()).includes("None yet."));
  assert.ok((await expect(200, me.call, "GET", me.page("money/bookings"))).includes("Nothing yet"));
  const id = await me.issued("invoice", { job_id: job, lines: [me.line({ unit_price: 100_001, model_id: model, commission: 2000 }), me.line({ unit_price: 20_000, description: "Our fee" })] });
  const [fee] = me.lines(id);
  await me.send("POST", `documents/${id}/credit`, { reason: "Less", lines: [{ line_id: fee.id, amount: 10_001 }] });
  const { data: made } = await me.send("POST", "documents", { from_job: job });
  assert.ok(made.id);
  assert.equal((await me.send("POST", "expenses", { spent_on: day(), category: "Travel", supplier: "", description: "Train", amount: 3_333, rebill: false, client_id: client, job_id: job })).status, 201);
  const page = await see();
  // 1,200.01 less 100.01 credited is 1,100.00. She keeps 80% of 900.00. 1,100 - 720 - 33.33 is 346.67.
  for (const text of ["£1,100.00", "£720.00", "£33.33", "£346.67", "Your commission is £180.00", "draft invoice that isn’t counted", "Train"]) assert.ok(page.includes(text), text);
  // Made from the booking, issued, and edited to name it as well: still counted once.
  const [{ version }] = sql("SELECT version FROM money_documents WHERE id = ?", made.id);
  assert.equal((await me.send("POST", `documents/${made.id}/issue`, { version })).status, 201);
  assert.ok((await see()).includes("£2,100.01"));
  const list = await expect(200, me.call, "GET", me.page("money/bookings?year=2026"));
  assert.ok(list.includes("Test booking") && list.includes("£2,100.01"));
  assert.ok((await expect(200, me.call, "GET", me.page("money/bookings?year=2025"))).includes("Nothing for that year"));
  assert.equal((await other.call("GET", other.page(`money/bookings/${job}`))).status, 404);
  assert.ok((await expect(200, me.call, "GET", me.page(`bookings/${job}`))).includes(`money/bookings/${job}`));
});
