import assert from "node:assert/strict";
import { test } from "node:test";
import { roster, stretch } from "../../lib/platform/bookings/roster.ts";
import { agency } from "./bookings-helper.mjs";

const models = [{ id: "a", name: "Ada" }, { id: "b", name: "Bea" }];
const job = (id, model_id, status, starts_on, ends_on = starts_on) => ({ id, model_id, title: id, status, starts_on, ends_on });
const off = (model_id, kind, starts_on, ends_on = starts_on) => ({ model_id, kind, starts_on, ends_on });
const states = (row) => row.cells.map((cell) => cell.state).join(" ");

test("the stretch of days is put right when it makes no sense", () => {
  assert.deepEqual(stretch("2027-02-27", "2027-03-01"), ["2027-02-27", "2027-02-28", "2027-03-01"]);
  assert.equal(stretch("2027-02-27", null).length, 14);
  assert.equal(stretch("2027-02-27", "2027-02-01").length, 14);
  assert.equal(stretch("2027-01-01", "2028-01-01").length, 31);
});

test("each day shows the firmest thing on it", () => {
  const days = stretch("2027-03-01", "2027-03-05");
  const [ada, bea] = roster(models, days, [job("coats", "a", "option", "2027-03-01", "2027-03-03"), job("hats", "a", "confirmed", "2027-03-02")], [off("a", "unavailable", "2027-03-02", "2027-03-03"), off("a", "travel", "2027-03-03", "2027-03-04"), off("b", "travel", "2027-03-05")]);
  assert.equal(states(ada), "option booked away travel free");
  assert.deepEqual(ada.cells[1].jobs, [{ id: "hats", title: "hats" }]);
  assert.equal(ada.free, 1);
  assert.equal(states(bea), "free free free free travel");
});

test("only people with nothing firm in the way are kept when asked", () => {
  const days = stretch("2027-03-01", "2027-03-02");
  const kept = (jobs, dates) => roster(models, days, jobs, dates, true).map((row) => row.name).join();
  assert.equal(kept([job("x", "a", "confirmed", "2027-03-02")], []), "Bea");
  assert.equal(kept([job("x", "a", "option", "2027-03-02")], [off("b", "unavailable", "2027-02-20", "2027-03-01")]), "Ada");
});

test("the page shows this workspace's models and filters them", async () => {
  const me = await agency();
  const [ada, bea] = [await me.model("Ada Free"), await me.model("Bea Busy")];
  await me.booking({ title: "Coat campaign", starts_on: "2027-03-02", ends_on: "2027-03-02" }, [bea], "confirmed");
  await me.send(201, "POST", `models/${ada}/dates`, { kind: "unavailable", startsOn: "2027-03-09", endsOn: "2027-03-09", note: "Private reason" });
  const look = async (query, call = me.call) => {
    const page = await call("GET", me.page(`bookings/free?${query}`));
    assert.equal(page.status, 200);
    return page.data;
  };
  const all = await look("from=2027-03-01&to=2027-03-10");
  assert.ok(all.includes("Booked: Coat campaign") && all.includes(">Away</span>") && !all.includes("Private reason"));
  const free = await look("from=2027-03-01&to=2027-03-03&open=1");
  assert.ok(free.includes("Ada Free") && !free.includes("Bea Busy") && free.includes("1 of 2 models are free."));
  assert.ok((await look("from=nonsense&to=2020-01-01&tag=none")).includes("Ada Free"));
  const other = await agency();
  assert.equal((await other.call("GET", me.page("bookings/free"))).status, 404);
});
