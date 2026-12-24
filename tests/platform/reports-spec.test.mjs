// What a report may be made of, without a database.
import assert from "node:assert/strict";
import { test } from "node:test";
import { expenseCategories } from "../../lib/platform/money/types.ts";
import { readSpec, specDays, specQuery, stepsBetween } from "../../lib/platform/reports/spec.ts";
import { subjectKeys, subjects } from "../../lib/platform/reports/subjects.ts";

const read = (query, money = true) => readSpec(new URLSearchParams(query), money);
const today = "2026-05-14";
const days = (period, from = "", to = "") => { const found = specDays({ period, from, to }, today); return [found.from, found.to]; };

test("only names from the lists get through", () => {
  const { spec } = read("subject=bookings&column=title&column=m.email&column=__proto__&column=constructor&group=constructor&how=drop&of=toString&by=__proto__&status=x' OR 1=1&period=for ever");
  assert.deepEqual([spec.columns, spec.group, spec.how, spec.of, spec.by, spec.status, spec.period], [["title"], "", "count", "", "starts", "", "year"]);
  assert.equal(read("subject=users"), null);
  assert.equal(read("subject=constructor"), null);
  assert.equal(read("subject=models&client=abc").spec.client, "", "models have no client to filter by");
});

test("someone who doesn't see money gets no amounts, not even to sort or count by", () => {
  for (const key of subjectKeys) {
    const found = read(`subject=${key}&${Object.keys(subjects[key].columns).map((name) => `column=${name}`).join("&")}&how=sum&of=fees`, false);
    if (subjects[key].money) { assert.equal(found, null, key); continue; }
    assert.ok(found.spec.columns.every((name) => subjects[key].columns[name].kind !== "money"), key);
    assert.deepEqual([found.spec.how, found.spec.of], ["count", ""], key);
  }
  assert.equal(read("subject=bookings&column=title&column=fees", false).partly, true);
  assert.equal(read("subject=bookings&column=title", false).partly, false);
  // A name that isn't marked as money but holds it would slip through, so the SQL is looked at too.
  for (const [key, subject] of Object.entries(subjects)) if (!subject.money) for (const [name, { kind, sql }] of Object.entries(subject.columns)) if (/fee|net|amount|total/.test(sql)) assert.equal(kind, "money", `${key}.${name}`);
});

test("a report reads back the same from its own address", () => {
  const { spec } = read("subject=bookings&column=title&column=fees&period=dates&from=2026-01-01&to=2026-02-01&client=c1&branch=none&label=A %26 B&group=client&how=average&of=fees&status=done");
  assert.deepEqual(read(specQuery(spec)).spec, spec);
  assert.equal(spec.label, "A & B");
});

test("periods are whole months, quarters and years", () => {
  assert.deepEqual(days("month"), ["2026-05-01", "2026-05-31"]);
  assert.deepEqual(days("last-month"), ["2026-04-01", "2026-04-30"]);
  assert.deepEqual(days("quarter"), ["2026-04-01", "2026-06-30"]);
  assert.deepEqual(days("last-quarter"), ["2026-01-01", "2026-03-31"]);
  assert.deepEqual(days("year"), ["2026-01-01", "2026-12-31"]);
  assert.deepEqual(days("last-year"), ["2025-01-01", "2025-12-31"]);
  assert.deepEqual(days("12-months"), ["2025-05-15", today]);
  assert.deepEqual(days("any"), ["", ""]);
  const january = specDays({ period: "last-quarter", from: "", to: "" }, "2026-01-31");
  assert.deepEqual([january.from, january.to], ["2025-10-01", "2025-12-31"]);
  assert.throws(() => days("dates", "2026-02-01", "2026-01-01"), /before the first/);
  assert.throws(() => days("dates", "2010-01-01", "2026-01-01"), /up to 5 years/);
  assert.throws(() => days("dates"), /Choose the first/);
  assert.equal(read("period=dates&from=2026-02-30&to=2026-03-01").spec.from, "", "no such day");
});

test("a gap in time is a line of its own", () => {
  assert.deepEqual(stepsBetween("2025-11-20", "2026-02-01", "month"), ["2025-11", "2025-12", "2026-01", "2026-02"]);
  assert.deepEqual(stepsBetween("2025-11-20", "2026-04-01", "quarter"), ["2025 Q4", "2026 Q1", "2026 Q2"]);
  assert.deepEqual(stepsBetween("2025-11-20", "2026-04-01", "year"), ["2025", "2026"]);
});

test("expense categories are the ones on the expense form", () => assert.deepEqual(Object.keys(subjects.expenses.status.options), [...expenseCategories]));
