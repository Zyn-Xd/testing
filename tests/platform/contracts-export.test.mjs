import assert from "node:assert/strict";
import { test } from "node:test";
import { agency } from "./bookings-helper.mjs";

test("contracts as a spreadsheet, without the ones someone may not see", async () => {
  const me = await agency();
  const model = await me.model("Ada");
  const make = async (name, fees) => {
    const { id } = await me.send(201, "POST", "contracts/templates", { name, body: "Hello {model_name}", fees });
    return me.send(201, "POST", "contracts/documents", { templateId: id, modelId: model, title: name, endsOn: "2027-12-31" });
  };
  await make("Open, plain", false);
  await make("With fees", true);
  const get = async (query, call = me.call) => {
    const answer = await call("GET", me.api(`contracts/export?${query}`));
    assert.equal(answer.status, 200);
    return answer.data.replace("\ufeff", "").trim().split("\r\n");
  };
  assert.deepEqual(await get("q=plain"), ["Contract,Client,Model,Status,Signed,Signers,Last day to sign,Ends", '"Open, plain",,Ada,Draft,0,1,,2027-12-31']);
  assert.equal((await get("")).length, 3);
  assert.equal((await get("status=sent")).length, 1);
  assert.doesNotMatch((await get("", await me.person("booker"))).join(), /With fees/);
  await (await agency()).call("GET", me.api("contracts/export")).then((answer) => assert.equal(answer.status, 404));
});
