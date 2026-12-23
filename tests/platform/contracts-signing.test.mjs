import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { test } from "node:test";
import { daysFromNow, orgId, sent, sql } from "./contracts-helper.mjs";
import { visitor, workspace } from "./helper.mjs";

const two = [{ name: "Ann", email: "ann@example.com", part: "Model" }, { name: "Ben", email: "ben@example.com", part: "Client" }];
const api = (link) => `/api${link}`;
const signing = (doc, name = "Ann Smith") => ({ action: "sign", name, agree: true, fingerprint: doc.fingerprint });
const kinds = (doc) => sql("SELECT kind FROM contract_events WHERE document_id = ? ORDER BY id", doc.id).map((e) => e.kind);

test("everyone reads, signs and gets a copy", async () => {
  const me = await workspace();
  const { path, doc, links } = await sent(me, { signers: two });
  const [ann, ben] = [visitor(), visitor()];
  const page = await ann("GET", links[0]);
  assert.equal(page.status, 200);
  assert.match(page.data, /Hello world/);
  assert.match(page.data, /noindex/);
  assert.doesNotMatch(page.data, /example\.com/, "no email addresses");
  assert.equal(kinds(doc).includes("opened"), false, "fetching the page isn't opening it");
  for (let i = 0; i < 2; i++) assert.equal((await ann("POST", api(links[0]), { action: "open" })).status, 200);

  const answer = async (part) => (await ann("POST", api(links[0]), { ...signing(doc), ...part })).status;
  assert.deepEqual([await answer({ agree: false }), await answer({ name: " " }), await answer({ fingerprint: "x" }), await answer({ action: "x" })], [400, 400, 409, 400]);
  assert.equal(await answer({}), 200);
  assert.equal(await answer({}), 409, "only once");
  assert.equal((await ann("POST", api(links[0]), { action: "decline", reason: "No", fingerprint: doc.fingerprint })).status, 409);
  assert.equal((await me.call("GET", path)).data.status, "sent");
  assert.equal((await ben("POST", api(links[1]), signing(doc, "Benjamin"))).status, 200);

  const after = (await me.call("GET", path)).data;
  assert.equal(after.status, "completed");
  assert.deepEqual(after.signers.map((s) => [s.status, s.signedName]), [["signed", "Ann Smith"], ["signed", "Benjamin"]]);
  assert.deepEqual(kinds(doc), ["created", "sent", "opened", "signed", "signed", "completed"]);
  assert.match((await ann("GET", links[0])).data, /Everyone has signed/);
  assert.match((await me.call("GET", me.page(`contracts/${doc.id}/print`))).data, /Benjamin/);
  assert.equal((await me.call("POST", `${path}/cancel`, {})).status, 409);
  assert.throws(() => sql("UPDATE contract_signers SET signed_name = 'x' WHERE document_id = ?", doc.id), /Already answered/);
  assert.throws(() => sql("UPDATE contract_events SET who = 'x' WHERE document_id = ?", doc.id), /cannot be changed/);
});

test("many answers at once: one wins", async () => {
  const me = await workspace();
  const { doc, links } = await sent(me);
  const answers = await Promise.all(Array.from({ length: 8 }, (_, i) => visitor()("POST", api(links[0]), i % 2 ? signing(doc, `Name ${i}`) : { action: "decline", reason: `Reason ${i}`, fingerprint: doc.fingerprint })));
  assert.equal(answers.filter((a) => a.status === 200).length, 1);
  assert.equal(answers.filter((a) => a.status === 409).length, 7);
  assert.equal(kinds(doc).filter((k) => k === "signed" || k === "declined").length, 1);
});

test("two people signing at once finishes it once", async () => {
  const me = await workspace();
  const { path, doc, links } = await sent(me, { signers: two });
  const answers = await Promise.all(links.map((link) => visitor()("POST", api(link), signing(doc))));
  assert.deepEqual(answers.map((a) => a.status), [200, 200]);
  assert.equal((await me.call("GET", path)).data.status, "completed");
  assert.equal(kinds(doc).filter((k) => k === "completed").length, 1);
});

test("in order: the second waits for the first", async () => {
  const me = await workspace();
  const { doc, links } = await sent(me, { signers: two, inOrder: true });
  const ben = visitor();
  const early = await ben("GET", links[1]);
  assert.match(early.data, /Someone else needs to sign first/);
  assert.equal((await ben("POST", api(links[1]), signing(doc))).status, 409);
  assert.equal((await visitor()("POST", api(links[0]), signing(doc))).status, 200);
  assert.equal((await ben("POST", api(links[1]), signing(doc))).status, 200);
});

test("declining stops everyone", async () => {
  const me = await workspace();
  const { path, doc, links } = await sent(me, { signers: two });
  assert.equal((await visitor()("POST", api(links[0]), { action: "decline", reason: "", fingerprint: doc.fingerprint })).status, 400);
  assert.equal((await visitor()("POST", api(links[0]), { action: "decline", reason: "Dates <b>clash</b>", fingerprint: doc.fingerprint })).status, 200);
  assert.equal((await visitor()("POST", api(links[1]), signing(doc))).status, 409);
  const other = await visitor()("GET", links[1]);
  assert.match(other.data, /was declined/);
  assert.doesNotMatch(other.data, /clash|Hello world/);
  const after = (await me.call("GET", path)).data;
  assert.deepEqual([after.status, after.signers[0].reason], ["declined", "Dates <b>clash</b>"]);
  // The page also carries its data in script blocks, as quoted text. Only real markup counts here.
  const markup = (await me.call("GET", me.page(`contracts/${doc.id}`))).data.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  assert.ok(markup.includes("&lt;b&gt;clash") && !markup.includes("<b>clash"));
});

test("links can be replaced, turned off, and run out", async () => {
  const me = await workspace();
  const { path, doc, links } = await sent(me);
  const link = `${path}/signers/${doc.signers[0].id}/link`;
  const works = async (address) => { const page = await visitor()("GET", address); return page.status === 200; };
  const { data: fresh } = await me.call("POST", link);
  assert.deepEqual([await works(links[0]), await works(fresh.path)], [false, true]);
  assert.equal((await visitor()("POST", api(links[0]), signing(doc))).status, 404);
  assert.equal((await me.call("DELETE", link)).status, 200);
  assert.equal(await works(fresh.path), false);
  assert.equal((await visitor()("POST", api(fresh.path), signing(doc))).status, 404);
  const { data: last } = await me.call("POST", link);
  sql("UPDATE contract_documents SET sign_by = ? WHERE id = ?", daysFromNow(-2), doc.id);
  assert.match((await visitor()("GET", last.path)).data, /time to sign has passed/);
  assert.equal((await visitor()("POST", api(last.path), signing(doc))).status, 409);
  assert.equal((await me.call("GET", me.api("contracts/documents?status=late"))).data.documents.length, 1);
  assert.equal((await me.call("POST", `${path}/extend`, { signBy: daysFromNow(3) })).status, 200);
  assert.equal((await visitor()("POST", api(last.path), signing(doc))).status, 200);
  assert.equal((await me.call("POST", `${path}/extend`, { signBy: daysFromNow(3) })).status, 409);
  sql("UPDATE contract_signers SET link_until = ? WHERE document_id = ?", daysFromNow(-2), doc.id);
  assert.equal(await works(last.path), false);
  assert.equal(await works(`/s/contracts/${"0".repeat(64)}`), false);
  assert.equal((await visitor()("POST", `/api/s/contracts/nonsense`, { action: "open" })).status, 404);
});

test("changed text can't be signed or printed", async () => {
  const me = await workspace();
  const { doc } = await sent(me);
  // The database refuses changes to sent text, so this puts in a contract whose text was wrong from the start.
  const [id, token] = [randomUUID(), createHash("sha256").update(randomUUID()).digest("hex")];
  sql("INSERT INTO contract_documents (id, org_id, title, status, body, sign_by, frozen, fingerprint, revision, created_at, updated_at, sent_at) VALUES (?, ?, 'Bad', 'sent', 'x', ?, 'Other words', ?, 'r', 1, 1, 1)", id, orgId(me), daysFromNow(5), doc.fingerprint);
  sql("INSERT INTO contract_signers (id, org_id, document_id, position, name, token_hash, link_until) VALUES (?, ?, ?, 1, 'Ann', ?, ?)", randomUUID(), orgId(me), id, createHash("sha256").update(token).digest("hex"), daysFromNow(5));
  const page = await visitor()("GET", `/s/contracts/${token}`);
  assert.match(page.data, /no longer matches/);
  assert.doesNotMatch(page.data, /Other words/);
  const answer = await visitor()("POST", `/api/s/contracts/${token}`, signing(doc));
  assert.equal(answer.status, 409);
  assert.match(answer.data.error, /no longer matches/);
  assert.match((await me.call("GET", me.page(`contracts/${id}`))).data, /no longer matches/);
  assert.doesNotMatch((await me.call("GET", me.page(`contracts/${id}/print`))).data, /Other words/);
});

test("what ends soon", async () => {
  const me = await workspace();
  const soon = await sent(me, { endsOn: daysFromNow(20) });
  await visitor()("POST", api(soon.links[0]), signing(soon.doc));
  await sent(me, { signBy: daysFromNow(3) });
  const later = await sent(me, { endsOn: daysFromNow(80) });
  await visitor()("POST", api(later.links[0]), signing(later.doc));
  const rows = async (days) => ((await me.call("GET", me.page(`contracts/ending?days=${days}`))).data.match(/<tr/g) ?? []).length;
  const [short, long] = [await rows(30), await rows(90)];
  assert.equal(long - short, 1);
  assert.equal(short, 4, "two headings, one ending and one waiting");
});

test("answers need the site itself, and have a limit", async () => {
  const me = await workspace();
  const { doc, links } = await sent(me);
  const guest = visitor();
  assert.equal((await guest("POST", api(links[0]), signing(doc), { origin: "https://evil.example" })).status, 403);
  let last;
  for (let i = 0; i < 41; i++) last = await guest("POST", api(links[0]), { action: "x" });
  assert.equal(last.status, 429);
});
