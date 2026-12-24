import assert from "node:assert/strict";
import { test } from "node:test";
import { hourSums, lengthText, overtime, worked } from "../../lib/platform/bookings/hours.ts";
import { agency } from "./bookings-helper.mjs";

const line = (starts, ends, break_minutes = 0) => ({ id: "", model_id: "", day: "", note: "", starts, ends, break_minutes });
const rules = { day_minutes: 480, rate: 15_000 };

test("hours worked, past midnight and with a break", () => {
  assert.deepEqual([worked(line("09:00", "17:30", 60)), worked(line("22:00", "02:00")), worked(line("08:00", "08:00"))], [450, 240, 1440]);
  assert.deepEqual([overtime(line("09:00", "17:00"), rules), overtime(line("09:00", "18:15", 30), rules)], [0, 45]);
  assert.deepEqual([lengthText(0), lengthText(45), lengthText(480), lengthText(570)], ["0 h", "45 min", "8 h", "9 h 30 min"]);
});
test("overtime is a share of the fee, rounded once", () => {
  // 800.00 for two days of 8 hours is 50.00 an hour. Three hours at one and a half times is 225.00.
  assert.deepEqual(hourSums([line("09:00", "19:00"), line("09:00", "18:00")], rules, 80_000, 2), { worked: 1140, over: 180, pay: 22_500 });
  assert.equal(hourSums([line("09:00", "17:20")], { ...rules, rate: 10_000 }, 100, 1).pay, 4); // 100 × 20 ÷ 480 is 4.17
  assert.equal(hourSums([], rules, 80_000, 1).pay, 0);
});

test("hours are noted, priced for people who may see money, and billed once", async () => {
  const [me, other] = [await agency(), await agency()];
  const [ada, bea, client] = [await me.model("Ada"), await me.model("=Bea"), await me.client("Acme")];
  const id = await me.booking({ title: "Coats", client_id: client, starts_on: "2027-05-04", ends_on: "2027-05-05" }, [ada, bea], "confirmed");
  await me.send(200, "PUT", `bookings/${id}/models/${ada}`, { fee: 80_000 });
  const at = `bookings/${id}/hours`;
  const [booker, viewer] = [await me.person("booker"), await me.person("viewer")];
  const note = (status, part, call) => me.send(status, "POST", at, { model: ada, day: "2027-05-04", starts: "09:00", ends: "17:00", break_minutes: 0, note: "", ...part }, call);
  await note(201, {}, booker);
  await note(201, { ends: "19:00" }, booker);
  await note(201, { day: "2027-05-05", ends: "18:00" });
  await note(201, { model: bea, ends: "20:00", note: "=1+1" });
  await note(403, {}, viewer);
  for (const bad of [{ day: "2027-05-06" }, { starts: "9am" }, { ends: "" }, { break_minutes: 480 }, { break_minutes: "60" }]) await note(400, bad);
  await note(404, { model: "nobody" });
  await other.send(404, "GET", at);
  await me.send(403, "PUT", at, { day_minutes: 480, rate: 15_000 }, booker);
  await me.send(400, "PUT", at, { day_minutes: 0, rate: 15_000 });
  await me.send(200, "PUT", at, { day_minutes: 480, rate: 15_000 });

  const mine = (await me.send(200, "GET", at)).people.find((p) => p.name === "Ada");
  assert.deepEqual([mine.lines.length, mine.worked, mine.over, mine.pay], [2, 1140, 180, 22_500]);
  const theirs = await me.send(200, "GET", at, undefined, booker);
  assert.ok(!JSON.stringify(theirs).includes("pay") && !JSON.stringify(theirs).includes("fee"));
  assert.ok(!(await booker("GET", me.page(at))).data.includes("£"));
  assert.match((await me.call("GET", me.page(at))).data, /worth £225\.00/);
  const csv = await me.send(200, "GET", `${at}/export`, undefined, viewer);
  assert.ok(csv.includes("Ada,2027-05-04,09:00,19:00,0,10,2,") && csv.includes("'=Bea") && csv.includes("'=1+1"));

  await me.send(403, "POST", `${at}/invoice`, {}, booker);
  const tries = await Promise.all([1, 2, 3].map(() => me.call("POST", me.api(`${at}/invoice`), {})));
  assert.deepEqual(tries.map((t) => t.status).sort(), [201, 409, 409]);
  const invoice = tries.find((t) => t.status === 201).data.id;
  const page = (await me.call("GET", me.page(`money/documents/${invoice}`))).data;
  assert.ok(page.includes("Ada, overtime on Coats, 3 h") && page.includes("225.00") && !page.includes("Bea, overtime"), "nobody without a fee is on it");
  await me.send(200, "DELETE", `money/documents/${invoice}`);
  await me.send(201, "POST", `${at}/invoice`, {});

  await other.send(404, "DELETE", `${at}/${mine.lines[0].id}`);
  await me.send(200, "DELETE", `${at}/${mine.lines[0].id}`);
  await me.send(404, "DELETE", `${at}/${mine.lines[0].id}`);
});
