import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, creditTax, hundredths, lineSums, numberText, percent, portion, split, statusOf, taxByRate, totals } from "../../lib/platform/money/sums.ts";

const line = (quantity, unit_price, tax_rate) => lineSums({ quantity, unit_price, tax_rate });

test("half a penny goes up, less goes down", () => {
  assert.deepEqual([percent(2, 2500), percent(1, 4999), percent(1, 5000), percent(3, 5000), percent(0, 2000)], [1, 0, 1, 2, 0]);
  assert.equal(portion(100, 1, 3), 33);
  assert.equal(portion(200, 1, 3), 67);
});

test("very large amounts stay exact", () => {
  assert.equal(portion(99_999_999_999, 99_999_999_998, 99_999_999_999), 99_999_999_998);
});

test("a line is rounded for its price, then for its tax", () => {
  assert.deepEqual(line(100, 25_000, 2000), { net: 25_000, tax: 5000 });
  assert.deepEqual(line(150, 33_333, 2000), { net: 50_000, tax: 10_000 }); // 499.995 becomes 500.00 before tax
  assert.deepEqual(line(33, 101, 1750), { net: 33, tax: 6 }); // 33.33 becomes 33, and 5.775 becomes 6
  assert.deepEqual(line(100, 999, 0), { net: 999, tax: 0 });
  assert.deepEqual(line(1, 1, 2000), { net: 0, tax: 0 });
});

test("totals add rounded lines and don't round again", () => {
  const lines = [line(100, 3, 2000), line(100, 3, 2000), line(100, 3, 2000)]; // 0.6p of tax each
  assert.deepEqual(totals(lines), { net: 9, tax: 3, total: 12 }); // 20% of the whole 9p would be 2p
  assert.deepEqual(totals([]), { net: 0, tax: 0, total: 0 });
});

test("tax is shown by rate and adds up to the total", () => {
  const lines = [{ ...line(100, 1001, 2000), tax_rate: 2000 }, { ...line(100, 777, 500), tax_rate: 500 }, { ...line(300, 55, 2000), tax_rate: 2000 }, { ...line(100, 400, 0), tax_rate: 0 }];
  const groups = taxByRate(lines);
  assert.deepEqual(groups.map((g) => g.rate), [2000, 500, 0]);
  assert.equal(groups.reduce((sum, g) => sum + g.tax, 0), totals(lines).tax);
  assert.equal(groups.reduce((sum, g) => sum + g.net, 0), totals(lines).net);
});

test("crediting a line in any steps gives back exactly its tax", () => {
  let seed = 7;
  const random = (max) => (seed = (seed * 48_271) % 2_147_483_647) % max;
  for (let i = 0; i < 3000; i++) {
    const whole = line(1 + random(500), 1 + random(9999), random(10_001));
    const before = { net: 0, tax: 0 };
    while (before.net < whole.net) {
      const amount = Math.min(whole.net - before.net, 1 + random(whole.net));
      const tax = creditTax(whole, before, amount);
      assert.ok(tax >= 0 && before.tax + tax <= whole.tax);
      before.net += amount;
      before.tax += tax;
    }
    assert.deepEqual(before, whole);
  }
  assert.equal(creditTax({ net: 0, tax: 0 }, { net: 0, tax: 0 }, 0), 0);
});

test("commission and share always add up to the fee", () => {
  assert.deepEqual(split(50_000, 2000), { fee: 10_000, share: 40_000 });
  assert.deepEqual(split(333, 1750), { fee: 58, share: 275 });
  assert.deepEqual(split(100, 0), { fee: 0, share: 100 });
  assert.deepEqual(split(100, 10_000), { fee: 100, share: 0 });
  for (let net = 0; net < 500; net++) for (const rate of [1, 333, 1250, 9999]) assert.equal(split(net, rate).fee + split(net, rate).share, net);
});

test("status comes from the sums and the day", () => {
  const today = "2027-03-10";
  const at = (part) => statusOf({ kind: "invoice", state: "issued", due_on: "2027-03-20", total: 1000, paid: 0, credited: 0, ...part }, today);
  assert.equal(at({}), "sent");
  assert.equal(at({ paid: 1 }), "part paid");
  assert.equal(at({ paid: 1000 }), "paid");
  assert.equal(at({ due_on: today }), "sent");
  assert.equal(at({ due_on: "2027-03-09" }), "overdue");
  assert.equal(at({ due_on: "2027-03-09", paid: 999 }), "overdue");
  assert.equal(at({ due_on: "2027-03-09", paid: 1000 }), "paid");
  assert.equal(at({ paid: 600, credited: 400 }), "paid");
  assert.equal(at({ paid: 1000, credited: 400 }), "paid"); // 4.00 to give back
  assert.equal(at({ credited: 1000 }), "credited");
  assert.equal(at({ state: "void", paid: 0 }), "void");
  assert.equal(at({ state: "draft" }), "draft");
  assert.equal(at({ kind: "quote", due_on: "2027-03-09" }), "expired");
  assert.equal(at({ kind: "quote", due_on: null }), "sent");
  assert.equal(at({ kind: "quote", state: "accepted", due_on: "2027-03-09" }), "accepted");
});

test("numbers, percentages and days as text", () => {
  assert.deepEqual([numberText("invoice", 7), numberText("credit", 12_345), numberText("quote", null)], ["INV-0007", "CN-12345", "Draft"]);
  assert.deepEqual([hundredths(1750), hundredths(100), hundredths(5)], ["17.5", "1", "0.05"]);
  assert.deepEqual([addDays("2028-02-28", 1), addDays("2027-12-31", 1), addDays("2027-03-28", 0)], ["2028-02-29", "2028-01-01", "2027-03-28"]);
});
