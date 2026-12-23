import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { colleague, daysFromNow, draft, orgId, records, sent, sql } from "./contracts-helper.mjs";
import { visitor, workspace } from "./helper.mjs";

const save = (doc, part = {}) => ({ revision: doc.revision, title: doc.title, body: doc.body, values: doc.values, fees: doc.fees, inOrder: doc.inOrder, endsOn: doc.endsOn, signers: doc.signers, ...part });

test("templates keep every version", async () => {
  const me = await workspace();
  const { data: { id } } = await me.call("POST", me.api("contracts/templates"), { starter: "model_release" });
  const path = me.api(`contracts/templates/${id}`);
  const first = (await me.call("GET", path)).data;
  assert.deepEqual([first.version, first.starter, first.name], [1, true, "Model release"]);
  assert.equal((await me.call("PUT", path, { name: "Release", body: "New {a}", note: "Shorter", version: 1 })).data.version, 2);
  assert.equal((await me.call("PUT", path, { name: "Release", body: "Lost", version: 1 })).status, 409);
  assert.equal((await me.call("GET", path)).data.body, "New {a}");
  const old = await me.call("GET", me.page(`contracts/templates/${id}/versions/1`));
  assert.equal(old.status, 200);
  assert.match(old.data, /What the client may do/);
  assert.equal((await me.call("GET", me.page(`contracts/templates/${id}`))).status, 200);
  assert.equal((await me.call("GET", me.page(`contracts/templates/${id}/versions/9`))).status, 404);
  assert.equal((await me.call("POST", `${path}/archive`, { archived: true })).status, 200);
  assert.equal((await me.call("GET", me.api("contracts/templates"))).data.templates.length, 0);
  assert.equal((await me.call("GET", me.api("contracts/templates?archived=1&q=rel"))).data.templates.length, 1);
  assert.equal((await me.call("POST", me.api("contracts/documents"), { templateId: id })).status, 409);
});

test("bad templates are refused", async () => {
  const me = await workspace();
  for (const part of [{ body: "" }, { body: "{Client Name}" }, { body: "x".repeat(50_001) }, { name: "" }, { starter: "nope" }]) {
    assert.equal((await me.call("POST", me.api("contracts/templates"), { name: "A", body: "B", ...part })).status, 400, JSON.stringify(part).slice(0, 60));
  }
});

test("blanks are filled from the client, model and job", async () => {
  const me = await workspace();
  const { client, model, job } = records(me);
  const { data: template } = await me.call("POST", me.api("contracts/templates"), { starter: "booking_confirmation" });
  const { data: { id } } = await me.call("POST", me.api("contracts/documents"), { templateId: template.id, modelId: model, jobId: job, endsOn: "2027-06-01" });
  const path = me.api(`contracts/documents/${id}`);
  const doc = (await me.call("GET", path)).data;
  assert.equal(doc.client.id, client, "the job's client is used");
  assert.deepEqual([doc.values.client_name, doc.values.model_name, doc.values.job_starts, doc.values.model_fee, doc.values.agency_name], ["Client **One**", "Model One", "Monday, 1 March 2027", "£1,250.50", me.workspace]);
  assert.equal(doc.fees, true, "a filled fee marks the contract");
  assert.deepEqual(doc.signers.map((s) => [s.name, s.part]), [["Model One", "Model"], ["Client **One**", "Client"]]);
  const refused = await me.call("POST", `${path}/send`, { revision: doc.revision, signBy: daysFromNow(5) });
  assert.equal(refused.status, 400);
  assert.match(refused.data.error, /Place, Hours/);
  const saved = (await me.call("PUT", path, save(doc, { body: "Ends {contract_end}. By {client_name} {place}", values: { contract_end: "never", place: "Leeds", gone: "x" } }))).data;
  assert.deepEqual(saved.values, { contract_end: "Tuesday, 1 June 2027", client_name: "Client **One**", place: "Leeds" });
  assert.equal((await me.call("PUT", path, save(doc))).status, 409, "an old copy can't overwrite a newer one");
});

test("sent text is frozen and has the right fingerprint", async () => {
  const me = await workspace();
  const { path, doc } = await sent(me, { body: "# Terms\n\nHello **{thing}**.", values: { thing: "a*b" } });
  assert.equal(doc.status, "sent");
  assert.equal(doc.frozen, "# Test contract\n\n# Terms\n\nHello **a\\*b**.\n");
  const file = await me.call("GET", `${path}/text`);
  assert.equal(createHash("sha256").update(file.data).digest("hex"), doc.fingerprint);
  assert.equal((await me.call("PUT", path, save(doc, { body: "Changed" }))).status, 409);
  assert.equal((await me.call("DELETE", path)).status, 409);
  assert.equal((await me.call("POST", `${path}/send`, { revision: doc.revision, signBy: daysFromNow(5) })).status, 409);
  assert.throws(() => sql("UPDATE contract_documents SET frozen = 'x' WHERE id = ?", doc.id), /cannot be changed/);
  assert.ok(!JSON.stringify(doc).includes("token"));
  for (const page of ["", "/print"]) {
    const { status, data } = await me.call("GET", me.page(`contracts/${doc.id}${page}`));
    assert.equal(status, 200);
    assert.match(data, new RegExp(doc.fingerprint));
  }
});

test("sending is checked", async () => {
  const me = await workspace();
  const { path, doc } = await draft(me);
  const send = async (part) => (await me.call("POST", `${path}/send`, { revision: doc.revision, signBy: daysFromNow(5), ...part })).status;
  assert.deepEqual([await send({ signBy: daysFromNow(-2) }), await send({ signBy: daysFromNow(400) }), await send({ signBy: "soon" }), await send({ revision: "x" })], [400, 400, 400, 409]);
  const both = await Promise.all([send({}), send({})]);
  assert.deepEqual(both.sort(), [200, 409]);
  assert.equal(sql("SELECT count(*) AS n FROM contract_events WHERE document_id = ? AND kind = 'sent'", doc.id)[0].n, 1);
  const nobody = await draft(me, { signers: [] });
  assert.equal((await me.call("POST", `${nobody.path}/send`, { revision: nobody.doc.revision, signBy: daysFromNow(5) })).status, 400);
});

test("cancel, copy as new and delete", async () => {
  const me = await workspace();
  const { path, doc, links } = await sent(me);
  assert.equal((await me.call("POST", `${path}/cancel`, { reason: "Plans changed" })).status, 200);
  assert.equal((await me.call("POST", `${path}/cancel`, {})).status, 409);
  const page = await visitor()("GET", links[0]);
  assert.match(page.data, /was cancelled/);
  assert.doesNotMatch(page.data, /Hello world/);
  const { data: { id } } = await me.call("POST", `${path}/copy`, {});
  const copy = (await me.call("GET", me.api(`contracts/documents/${id}`))).data;
  assert.deepEqual([copy.status, copy.copiedFrom, copy.values.thing, copy.signers.length, copy.signers[0].hasLink, copy.frozen], ["draft", doc.id, "world", 1, false, null]);
  assert.equal((await me.call("DELETE", me.api(`contracts/documents/${id}`))).status, 200);
  assert.equal((await me.call("GET", me.api(`contracts/documents/${id}`))).status, 404);
  assert.deepEqual(sql("SELECT kind FROM contract_events WHERE document_id = ? ORDER BY id", doc.id).map((e) => e.kind), ["created", "sent", "cancelled", "copied"]);
});

test("fees are only for people who may see them", async () => {
  const me = await workspace();
  const { model, job } = records(me);
  const booker = await colleague(me, "booker");
  const { data: template } = await me.call("POST", me.api("contracts/templates"), { starter: "booking_confirmation" });
  const make = async (who) => (await who.call("POST", me.api("contracts/documents"), { templateId: template.id, modelId: model, jobId: job })).data.id;
  const [hidden, open] = [await make(me), await make(booker)];

  for (const [method, end, body] of [["GET", ""], ["PUT", "", {}], ["DELETE", ""], ["POST", "/copy", {}], ["POST", "/cancel", {}], ["POST", "/send", {}]]) {
    assert.equal((await booker.call(method, me.api(`contracts/documents/${hidden}${end}`), body)).status, 404, `${method} ${end}`);
  }
  assert.equal((await booker.call("GET", me.page(`contracts/${hidden}`))).status, 404);
  assert.deepEqual((await booker.call("GET", me.api("contracts/documents"))).data.documents.map((d) => d.id), [open]);

  const path = me.api(`contracts/documents/${open}`);
  const theirs = await booker.call("GET", path);
  assert.equal(theirs.data.values.model_fee, undefined);
  assert.doesNotMatch(JSON.stringify(theirs.data), /1,250/);
  assert.doesNotMatch((await booker.call("GET", me.page(`contracts/${open}`))).data, /1,250/);
  assert.equal((await booker.call("PUT", path, save(theirs.data, { values: { model_fee: "£1" } }))).status, 403);
  assert.equal((await booker.call("PUT", path, save(theirs.data, { fees: true }))).status, 403);
  assert.equal((await booker.call("POST", `${path}/fees`, { fees: "on" })).status, 403);

  // When a manager saves it the fee is filled in, and the setting can't be left off.
  const managed = (await me.call("PUT", path, save(theirs.data, { fees: false }))).data;
  assert.deepEqual([managed.values.model_fee, managed.fees], ["£1,250.50", true]);
  assert.equal((await booker.call("GET", path)).status, 404);
  assert.equal(sql("SELECT count(*) AS n FROM activity WHERE org_id = ? AND subject LIKE '%Booking confirmation%' AND subject_id = ?", orgId(me), hidden)[0].n, 0, "the history doesn't name it");

  const plain = await sent(me);
  assert.equal((await booker.call("GET", plain.path)).status, 200);
  assert.equal((await me.call("POST", `${plain.path}/fees`, { fees: "on" })).status, 200);
  assert.equal((await booker.call("GET", plain.path)).status, 404);
  assert.equal((await booker.call("GET", `${plain.path}/text`)).status, 404);
  assert.equal((await booker.call("GET", me.page(`contracts/${plain.doc.id}/print`))).status, 404);

  const { data: priced } = await me.call("POST", me.api("contracts/templates"), { name: "Prices", body: "It costs £900.", fees: true });
  assert.equal((await booker.call("GET", me.api(`contracts/templates/${priced.id}`))).status, 404);
  assert.equal((await booker.call("GET", me.page(`contracts/templates/${priced.id}/versions/1`))).status, 404);
  assert.equal((await booker.call("POST", me.api("contracts/documents"), { templateId: priced.id })).status, 404);
});

test("a viewer can look but not change", async () => {
  const me = await workspace();
  const { path, doc, template } = await draft(me);
  const viewer = await colleague(me, "viewer");
  assert.equal((await viewer.call("GET", path)).status, 200);
  for (const page of ["contracts", `contracts/${doc.id}`, `contracts/templates/${template}`]) assert.equal((await viewer.call("GET", me.page(page))).status, 200, page);
  assert.equal((await viewer.call("GET", me.page("contracts/new"))).status, 404);
  for (const [method, end] of [["PUT", ""], ["DELETE", ""], ["POST", "/send"], ["POST", "/copy"]]) assert.equal((await viewer.call(method, path + end, {})).status, 403, method + end);
  assert.equal((await viewer.call("POST", me.api("contracts/templates"), { starter: "model_release" })).status, 403);
});

test("another workspace finds nothing", async () => {
  const [me, other] = await Promise.all([workspace(), workspace()]);
  const { path, doc, template } = await sent(me);
  const theirs = path.replace(me.handle, other.handle);
  const signer = doc.signers[0].id;
  for (const [method, end] of [["GET", ""], ["GET", "/text"], ["PUT", ""], ["DELETE", ""], ["POST", "/send"], ["POST", "/cancel"], ["POST", "/extend"], ["POST", "/copy"], ["POST", "/fees"], ["POST", `/signers/${signer}/link`], ["DELETE", `/signers/${signer}/link`]]) {
    const body = method === "GET" || method === "DELETE" ? undefined : { revision: doc.revision, signBy: daysFromNow(3), fees: "on" };
    assert.equal((await other.call(method, theirs + end, body)).status, 404, `${method} ${end}`);
    assert.equal((await other.call(method, path + end, body)).status, 404, `${method} ${end} in a workspace they aren't in`);
  }
  for (const page of [`contracts/${doc.id}`, `contracts/${doc.id}/print`, `contracts/templates/${template}`, `contracts/templates/${template}/versions/1`]) assert.equal((await other.call("GET", other.page(page))).status, 404, page);
  const api = other.api(`contracts/templates/${template}`);
  assert.deepEqual([(await other.call("GET", api)).status, (await other.call("PUT", api, { version: 1, name: "x", body: "x" })).status, (await other.call("POST", `${api}/archive`, { archived: true })).status], [404, 404, 404]);
  // Records of another workspace can't be put on a contract, nor its template used.
  const mine = records(me);
  const { data: own } = await other.call("POST", other.api("contracts/templates"), { name: "A", body: "{client_name}" });
  for (const ids of [{ clientId: mine.client }, { modelId: mine.model }, { jobId: mine.job }, { templateId: template }]) assert.equal((await other.call("POST", other.api("contracts/documents"), { templateId: own.id, ...ids })).status, 404, JSON.stringify(ids));
  // A signer id from one contract doesn't work on another.
  const second = await sent(other);
  assert.equal((await other.call("POST", `${second.path}/signers/${signer}/link`)).status, 404);
  assert.equal((await me.call("GET", path)).data.status, "sent");
});

test("lists: search, filters and pages", async () => {
  const me = await workspace();
  const { client, model, job } = records(me);
  const { data: template } = await me.call("POST", me.api("contracts/templates"), { name: "A", body: "Text" });
  const make = (rest) => me.call("POST", me.api("contracts/documents"), { templateId: template.id, ...rest });
  await make({ title: "100% cotton", clientId: client });
  await make({ title: "Other", modelId: model, jobId: job });
  for (let i = 0; i < 26; i++) assert.equal((await make({ title: `Bulk ${i}` })).status, 201);
  const list = async (query) => (await me.call("GET", me.api(`contracts/documents?${query}`))).data;
  assert.deepEqual((await list("q=0%25 c")).documents.map((d) => d.title), ["100% cotton"]);
  assert.deepEqual((await list("q=model one")).documents.map((d) => d.title), ["Other"]);
  assert.deepEqual((await list(`job=${job}&client=${client}`)).documents.map((d) => d.title), ["Other"]);
  const [one, two] = [await list("q=bulk"), await list("q=bulk&page=2")];
  assert.deepEqual([one.documents.length, one.more, two.documents.length, two.more], [25, true, 1, false]);
  assert.equal((await list("status=sent")).documents.length, 0);
  const page = await me.call("GET", me.page("contracts?q=bulk&page=2"));
  assert.equal(page.status, 200);
  assert.match(page.data, /Previous/);
});
