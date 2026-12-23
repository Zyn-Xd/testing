import assert from "node:assert/strict";
import { test } from "node:test";
import { agency } from "./bookings-helper.mjs";

test("a booking warns when someone on it is away, and the picker says who is busy", async () => {
  const me = await agency();
  const [ada, bea, cleo] = [await me.model("Ada"), await me.model("Bea"), await me.model("Cleo")];
  const dates = (model, startsOn, endsOn, kind = "unavailable") => me.send(201, "POST", `models/${model}/dates`, { kind, startsOn, endsOn, note: "Family wedding" });
  await dates(ada, "2027-04-02", "2027-04-04");
  await dates(bea, "2027-04-05", "2027-04-05", "travel");
  const id = await me.booking({ title: "Coats", starts_on: "2027-04-04", ends_on: "2027-04-05" }, [ada, bea]);
  await me.booking({ title: "Hats", starts_on: "2027-04-05", ends_on: "2027-04-05" }, [cleo], "confirmed");
  const open = async (call = me.call, job = id) => (await call("GET", me.page(`bookings/${job}`))).data;
  const page = await open();
  assert.ok(page.includes("Ada can’t work 2 Apr 2027 to 4 Apr 2027 (Family wedding)."), "says who, when and why");
  assert.ok(!page.includes("Bea can’t work"), "travel isn't the same as being away");
  assert.ok(page.includes("Cleo (already booked)"));
  const seen = await open(await me.person("viewer"));
  assert.ok(seen.includes("Ada can’t work") && !seen.includes("Family wedding"), "the reason stays with people who change records");
  await me.send(200, "POST", `bookings/${id}/status`, { from: "enquiry", to: "confirmed" });
  const later = await me.booking({ title: "Later", starts_on: "2027-04-06", ends_on: "2027-04-06" }, [ada]);
  assert.ok(!(await open(me.call, later)).includes("is away on these dates"));
});
