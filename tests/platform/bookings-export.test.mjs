import assert from "node:assert/strict";
import { test } from "node:test";
import { agency } from "./bookings-helper.mjs";

test("the bookings list as a spreadsheet, with the page's filters", async () => {
  const me = await agency();
  const id = await me.booking({ title: "=Lookbook, day 1", client_id: await me.client("Acme"), starts_on: "2027-03-01", ends_on: "2027-03-02", location: "Pier" }, [await me.model("Ada")], "option");
  await me.send(200, "PUT", `bookings/${id}/models/${(await me.read(id)).models[0].model_id}`, { fee: 45050 });
  await me.booking({ title: "Undated" });
  const get = async (query, call = me.call) => {
    const answer = await call("GET", me.api(`bookings/export?${query}`));
    assert.equal(answer.status, 200);
    assert.match(answer.headers.get("content-disposition"), /bookings-\d{4}-\d\d-\d\d\.csv/);
    return answer.data.replace("\ufeff", "").trim().split("\r\n");
  };
  assert.deepEqual(await get("status=option"), ["Booking,Status,First day,Last day,Client,Models,Location,Call time,Fees (GBP)", `"'=Lookbook, day 1",Option,2027-03-01,2027-03-02,Acme,Ada,Pier,,450.5`]);
  assert.equal((await get("")).length, 3);
  const booker = (await get("", await me.person("booker"))).join();
  assert.doesNotMatch(booker, /Fees|450/, "no fees for people who can't see money");
  await (await agency()).call("GET", me.api("bookings/export")).then((answer) => assert.equal(answer.status, 404));
});
