import assert from "node:assert/strict";
import { test } from "node:test";
import { agency } from "./bookings-helper.mjs";

test("a draft can be pointed at other records, and only untouched blanks follow", async () => {
  const me = await agency();
  const [ada, bea, acme, best] = [await me.model("Ada"), await me.model("Bea"), await me.client("Acme"), await me.client("Best")];
  const job = await me.booking({ title: "Lookbook", client_id: best, starts_on: "2027-03-01" }, [bea]);
  await me.send(200, "PUT", `bookings/${job}/models/${bea}`, { fee: 50000 });
  const template = (await me.send(201, "POST", "contracts/templates", { name: "Job", body: "{model_name} works for {client_name} on {job_title}. {place}" })).id;
  const { id } = await me.send(201, "POST", "contracts/documents", { templateId: template, clientId: acme, modelId: ada });
  const at = `contracts/documents/${id}`;
  const first = await me.send(200, "GET", at);
  const saved = await me.send(200, "PUT", at, { ...first, values: { ...first.values, model_name: "Ada L", place: "Leeds" } });
  const about = { clientId: "", modelId: bea, jobId: job, revision: saved.revision };
  await me.send(400, "PUT", `${at}/about`, { ...about, clientId: acme });
  const after = await me.send(200, "PUT", `${at}/about`, about);
  assert.deepEqual([after.client.name, after.model.name, after.job.name], ["Best", "Bea", "Lookbook"], "the booking brings its client");
  assert.deepEqual(after.values, { model_name: "Ada L", client_name: "Best", job_title: "Lookbook", place: "Leeds" });
  assert.equal(after.signers.length, 2, "the signers stay");
  await me.send(409, "PUT", `${at}/about`, about);
  await me.send(404, "PUT", `${at}/about`, { ...about, revision: after.revision, modelId: "nope" });
  await me.send(403, "PUT", `${at}/about`, about, await me.person("viewer"));
  await (await agency()).send(404, "PUT", `${at}/about`, about);
  const none = await me.send(200, "PUT", `${at}/about`, { clientId: "", modelId: "", jobId: "", revision: after.revision });
  assert.deepEqual([none.client, none.values], [null, { model_name: "Ada L", place: "Leeds" }]);
});
